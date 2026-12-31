package in.nnmart.returns;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import in.nnmart.customer.CustomerInvoice;
import in.nnmart.customer.CustomerInvoiceRepository;
import in.nnmart.customer.InvoiceLine;
import in.nnmart.inventory.InventoryStockService;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.product.ProductUnit;
import in.nnmart.product.ProductUnitRepository;

@Service
public class CustomerReturnService {
    private final CustomerReturnRepository returns;
    private final CustomerReturnLineRepository returnLines;
    private final CustomerInvoiceRepository invoices;
    private final ProductRepository products;
    private final ProductUnitRepository productUnits;
    private final InventoryStockService stock;

    public CustomerReturnService(CustomerReturnRepository returns, CustomerReturnLineRepository returnLines,
            CustomerInvoiceRepository invoices, ProductRepository products, ProductUnitRepository productUnits,
            InventoryStockService stock) {
        this.returns = returns;
        this.returnLines = returnLines;
        this.invoices = invoices;
        this.products = products;
        this.productUnits = productUnits;
        this.stock = stock;
    }

    @Transactional(readOnly = true)
    public List<CustomerReturnResponse> listReturns() {
        return returns.findAllByOrderByCreatedAtDesc().stream().map(CustomerReturnResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<EligibleReturnInvoiceResponse> eligibleInvoices() {
        List<EligibleReturnInvoiceResponse> result = new ArrayList<>();
        for (CustomerInvoice invoice : invoices.findAllByOrderByCreatedAtDesc()) {
            List<EligibleReturnInvoiceResponse.Line> eligibleLines = new ArrayList<>();
            for (InvoiceLine line : invoice.getLines()) {
                Product product = resolveProduct(line);
                if (product == null || line.getId() == null) continue;
                BigDecimal returned = returnLines.sumReturnedQuantity(line.getId());
                BigDecimal eligible = line.getQuantity().subtract(returned);
                if (eligible.signum() <= 0) continue;
                eligibleLines.add(new EligibleReturnInvoiceResponse.Line(line.getId(), product.getId(),
                        line.getProductName(), line.getSku(), line.getUnitName(), product.getUnit(),
                        line.getQuantity(), returned, eligible));
            }
            if (!eligibleLines.isEmpty()) {
                result.add(new EligibleReturnInvoiceResponse(invoice.getId(), invoice.getInvoiceNumber(),
                        invoice.getCustomer().getId(), invoice.getCustomer().getName(), invoice.getCustomer().getPhone(),
                        invoice.getCreatedAt(), eligibleLines));
            }
        }
        return result;
    }

    @Transactional
    public CustomerReturnResponse create(CustomerReturnRequest request) {
        CustomerReturn duplicate = returns.findByRequestKey(request.requestKey()).orElse(null);
        if (duplicate != null) return CustomerReturnResponse.from(duplicate);

        CustomerInvoice invoice = invoices.findByIdForUpdate(request.invoiceId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Original invoice not found"));
        String type = request.financialAdjustmentType();
        String reference = clean(request.financialReference());
        BigDecimal amount = request.financialAmount() == null ? BigDecimal.ZERO : request.financialAmount();
        if (!"NONE".equals(type) && (reference == null || amount.signum() <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A refund or credit needs a positive amount and reference");
        }
        if ("NONE".equals(type)) { reference = null; amount = BigDecimal.ZERO; }

        Map<Long, InvoiceLine> invoiceLinesById = new TreeMap<>();
        for (InvoiceLine line : invoice.getLines()) invoiceLinesById.put(line.getId(), line);
        Set<Long> requestedIds = new HashSet<>();
        List<PlannedReturnLine> planned = new ArrayList<>();
        Map<Long, Product> productsToLock = new TreeMap<>();
        for (CustomerReturnLineRequest requested : request.lines()) {
            if (!requestedIds.add(requested.originalInvoiceLineId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each original invoice line can appear only once per return");
            }
            InvoiceLine invoiceLine = invoiceLinesById.get(requested.originalInvoiceLineId());
            if (invoiceLine == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return line does not belong to the selected invoice");
            BigDecimal alreadyReturned = returnLines.sumReturnedQuantity(invoiceLine.getId());
            BigDecimal remaining = invoiceLine.getQuantity().subtract(alreadyReturned);
            if (requested.quantity().compareTo(remaining) > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Return quantity exceeds the remaining quantity for " + invoiceLine.getProductName());
            }
            Product product = resolveProduct(invoiceLine);
            if (product == null) throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Could not match the original invoice item to a product");
            BigDecimal baseSold = baseQuantity(invoiceLine, product);
            BigDecimal baseReturned = requested.quantity().multiply(baseSold)
                    .divide(invoiceLine.getQuantity(), 3, RoundingMode.HALF_UP);
            planned.add(new PlannedReturnLine(invoiceLine, product, requested, baseReturned));
            productsToLock.put(product.getId(), product);
        }

        Map<Long, Product> lockedProducts = new TreeMap<>();
        for (Long productId : productsToLock.keySet()) lockedProducts.put(productId, stock.lockProduct(productId));

        String returnNumber = "RET-" + request.requestKey().replace("-", "").substring(0, 12).toUpperCase();
        CustomerReturn record = new CustomerReturn(returnNumber, request.requestKey(), invoice, invoice.getCustomer(),
                request.returnDate(), request.reason().trim(), type, reference, amount);
        for (PlannedReturnLine line : planned) {
            Product product = lockedProducts.get(line.product().getId());
            String condition = line.request().condition();
            stock.receiveCustomerReturn(product, line.baseQuantity(), condition,
                    "Customer return " + returnNumber + " for invoice " + invoice.getInvoiceNumber());
            record.addLine(new CustomerReturnLine(record, line.invoiceLine().getId(), product,
                    line.invoiceLine().getProductName(), line.request().quantity(), line.baseQuantity(), condition));
        }
        return CustomerReturnResponse.from(returns.save(record));
    }

    private Product resolveProduct(InvoiceLine line) {
        if (line.getProduct() != null) return line.getProduct();
        if (line.getSku() == null || line.getSku().isBlank()) return null;
        return products.findBySkuIgnoreCase(line.getSku().trim()).orElse(null);
    }

    private BigDecimal baseQuantity(InvoiceLine line, Product product) {
        if (line.getBaseQuantity() != null && line.getBaseQuantity().signum() > 0) return line.getBaseQuantity();
        BigDecimal factor = BigDecimal.ONE;
        String unitName = clean(line.getUnitName());
        if (unitName != null && !unitName.equalsIgnoreCase(product.getUnit())) {
            ProductUnit unit = productUnits.findByProductIdOrderByBaseQuantityAsc(product.getId()).stream()
                    .filter(candidate -> candidate.getUnitName().equalsIgnoreCase(unitName))
                    .findFirst().orElse(null);
            if (unit != null) factor = unit.getBaseQuantity();
        }
        BigDecimal base = line.getQuantity().multiply(factor).setScale(3, RoundingMode.HALF_UP);
        line.setProduct(product);
        line.setBaseQuantity(base);
        return base;
    }

    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private record PlannedReturnLine(InvoiceLine invoiceLine, Product product, CustomerReturnLineRequest request, BigDecimal baseQuantity) {}
}
