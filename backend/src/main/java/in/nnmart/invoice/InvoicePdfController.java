package in.nnmart.invoice;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import jakarta.validation.Valid;
import in.nnmart.customer.CustomerInvoice;
import in.nnmart.customer.CustomerInvoiceRepository;
import in.nnmart.customer.CustomerLedgerRepository;
import in.nnmart.customer.InvoiceLine;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/invoices")
public class InvoicePdfController {
    private final InvoicePdfService pdfService;
    private final CustomerInvoiceRepository invoices;
    private final CustomerLedgerRepository ledger;

    public InvoicePdfController(InvoicePdfService pdfService, CustomerInvoiceRepository invoices,
            CustomerLedgerRepository ledger) {
        this.pdfService = pdfService;
        this.invoices = invoices;
        this.ledger = ledger;
    }

    /** Allows a development payload to preview the PDF layout. */
    @PostMapping("/pdf-preview")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> createPdfPreview(@Valid @RequestBody InvoicePdfRequest request) {
        try {
            Path path = pdfService.generate(request);
            return Map.of(
                "message", "PDF generated",
                "savedPath", path.toString()
            );
        } catch (java.nio.file.FileAlreadyExistsException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, ex.getMessage());
        } catch (IOException ex) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not save invoice PDF: " + ex.getMessage()
            );
        }
    }

    @PostMapping("/{invoiceId}/pdf")
    @Transactional(readOnly = true)
    public Map<String, String> saveInvoicePdf(@PathVariable Long invoiceId,
            @RequestParam(defaultValue = "tax") String documentType) {
        String type = documentType.trim().toLowerCase(java.util.Locale.ROOT);
        if (!type.equals("tax") && !type.equals("bill")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Document type must be tax or bill");
        }
        CustomerInvoice saved = findInvoice(invoiceId);
        InvoicePdfRequest request = buildPdfRequest(saved);
        try {
            Path path = pdfService.generate(request, type);
            return Map.of("message", "PDF saved", "savedPath", path.toString(),
                "invoiceNumber", saved.getInvoiceNumber());
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not save invoice PDF: " + ex.getMessage());
        }
    }

    private CustomerInvoice findInvoice(Long invoiceId) {
        return invoices.findById(invoiceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    private InvoicePdfRequest buildPdfRequest(CustomerInvoice saved) {
        List<InvoicePdfRequest.InvoiceLine> items = saved.getLines().stream().map(line ->
            new InvoicePdfRequest.InvoiceLine(line.getProductName(),
                line.getProduct() == null ? null : line.getProduct().getHsnCode(),
                line.getQuantity(), line.getUnitPrice(), line.getGstRate(), line.getLineTotal())
        ).toList();
        BigDecimal discount = saved.getLines().stream().map(InvoiceLine::getDiscount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal tax = saved.getLines().stream().map(InvoiceLine::getGstAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal subtotal = saved.getTotalAmount().subtract(tax).add(discount);
        BigDecimal cgst = tax.divide(BigDecimal.valueOf(2), 2, java.math.RoundingMode.HALF_UP);
        BigDecimal sgst = tax.subtract(cgst);
        var customer = saved.getCustomer();
        String paymentMode = ledger.findByCustomer_IdOrderByCreatedAtAscIdAsc(customer.getId()).stream()
            .filter(entry -> "PAYMENT".equals(entry.getEntryType()))
            .filter(entry -> entry.getAllocation() != null
                && entry.getAllocation().startsWith(saved.getInvoiceNumber() + ":"))
            .map(entry -> entry.getPaymentMode() == null ? "" : entry.getPaymentMode())
            .filter(mode -> !mode.isBlank()).distinct().collect(Collectors.joining(", "));
        if (paymentMode.isBlank()) paymentMode = saved.getPaidAmount().signum() == 0 ? "UNPAID" : "RECORDED";
        String customerType = customer.getCustomerType();
        BigDecimal remainingCustomerBalance = "HOTEL".equalsIgnoreCase(customerType)
            ? ledger.outstandingBalance(customer.getId())
            : BigDecimal.ZERO;
        return new InvoicePdfRequest(
            saved.getInvoiceNumber(), saved.getCreatedAt().toLocalDate(), customer.getName(),
            customer.getPhone(), customer.getGstin(), customerType, "N&N MART", null, null,
            items, subtotal, discount, cgst, sgst, BigDecimal.ZERO, saved.getTotalAmount(),
            paymentMode, remainingCustomerBalance, saved.getPaidAmount());
    }
}
