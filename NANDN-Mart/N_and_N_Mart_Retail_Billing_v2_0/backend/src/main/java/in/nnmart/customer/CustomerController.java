package in.nnmart.customer;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import in.nnmart.payments.PaymentHistoryResponse;
import in.nnmart.payments.PaymentRequest;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.product.ProductUnitRepository;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {

    private final CustomerRepository customers;
    private final CustomerLedgerRepository ledger;
    private final CustomerInvoiceRepository invoices;
    private final ProductRepository products;
    private final ProductUnitRepository productUnits;

    public CustomerController(CustomerRepository customers, CustomerLedgerRepository ledger,
            CustomerInvoiceRepository invoices, ProductRepository products,
            ProductUnitRepository productUnits) {
        this.customers = customers;
        this.ledger = ledger;
        this.invoices = invoices;
        this.products = products;
        this.productUnits = productUnits;
    }

    @GetMapping
    public List<CustomerResponse> list() {
        return withBalances(customers.findByActiveTrueOrderByNameAsc());
    }

    @GetMapping("/inactive")
    public List<CustomerResponse> listInactive() {
        return withBalances(customers.findByActiveFalseOrderByNameAsc());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CustomerResponse create(@Valid @RequestBody CustomerRequest request) {
        ensurePhoneAvailable(request.phone().trim(), null);

        Customer customer = new Customer();
        apply(customer, request);
        Customer saved = customers.save(customer);

        BigDecimal opening = request.openingBalance() == null ? BigDecimal.ZERO : request.openingBalance();
        if (opening.signum() > 0) {
            ledger.save(new CustomerLedgerEntry(saved, CustomerLedgerEntry.OPENING_BALANCE,
                    opening, null, null, "Opening balance", null));
        }
        return CustomerResponse.from(saved, balanceOf(saved.getId()));
    }

    @PutMapping("/{id}")
    @Transactional
    public CustomerResponse update(
            @PathVariable("id") Long id,
            @Valid @RequestBody CustomerRequest request) {

        Customer current = find(id);
        ensurePhoneAvailable(request.phone().trim(), id);

        apply(current, request);
        return CustomerResponse.from(customers.save(current), balanceOf(id));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {
        Customer customer = find(id);
        customer.setActive(false);
        customers.save(customer);
    }

    @PutMapping("/{id}/activate")
    public CustomerResponse activate(@PathVariable("id") Long id) {
        Customer customer = find(id);
        customer.setActive(true);
        return CustomerResponse.from(customers.save(customer), balanceOf(id));
    }

    @GetMapping("/{id}/ledger")
    public List<CustomerLedgerEntry> ledger(@PathVariable("id") Long id) {
        find(id);
        return ledger.findByCustomer_IdOrderByCreatedAtAscIdAsc(id);
    }

    @GetMapping("/{id}/invoices")
    public List<InvoiceResponse> invoices(@PathVariable("id") Long id) {
        find(id);
        return invoices.findByCustomer_IdOrderByCreatedAtAscIdAsc(id).stream()
            .map(InvoiceResponse::from)
            .toList();
    }

    /**
     * Creates an invoice (INV01, INV02, ...) that increases the customer's balance.
     */
    @PostMapping("/{id}/invoices")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public InvoiceResponse createInvoice(
            @PathVariable("id") Long id,
            @Valid @RequestBody InvoiceRequest request) {

        Customer customer = customers.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));

        if (!customer.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer is inactive");
        }

        String number = nextInvoiceNumber();
        String notes = clean(request.notes());
        List<InvoiceLineRequest> itemRequests = validatedItems(request);

        CustomerInvoice invoice = new CustomerInvoice(customer, number, request.amount(), notes);
        addLines(invoice, itemRequests);
        CustomerInvoice saved = invoices.save(invoice);
        ledger.save(new CustomerLedgerEntry(customer, CustomerLedgerEntry.INVOICE,
                request.amount(), null, number, notes == null ? "Invoice " + number : notes, null));
        return InvoiceResponse.from(saved);
    }

    /**
     * Edits an invoice (order). The invoice is moved to the customer given in the path. A changed total
     * posts an ADJUSTMENT ledger row for the difference, so the balance follows. The total cannot drop
     * below the amount already paid, and the customer can only change while nothing has been paid.
     */
    @PutMapping("/{id}/invoices/{invoiceId}")
    @Transactional
    public InvoiceResponse updateInvoice(
            @PathVariable("id") Long id,
            @PathVariable("invoiceId") Long invoiceId,
            @Valid @RequestBody InvoiceRequest request) {

        Customer target = customers.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        CustomerInvoice invoice = invoices.findById(invoiceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found"));
        Customer owner = customers.findByIdForUpdate(invoice.getCustomer().getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));

        if (!target.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer is inactive");
        }

        BigDecimal paid = invoice.getPaidAmount();
        if (request.amount().compareTo(paid) < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Total cannot be less than the amount already paid (" + paid.toPlainString() + ")");
        }

        boolean customerChanged = !owner.getId().equals(target.getId());
        if (customerChanged && paid.signum() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Customer cannot be changed after a payment has been recorded on this order");
        }

        List<InvoiceLineRequest> itemRequests = validatedItems(request);
        String number = invoice.getInvoiceNumber();
        String notes = clean(request.notes());
        BigDecimal oldTotal = invoice.getTotalAmount();
        BigDecimal newTotal = request.amount();

        if (customerChanged) {
            ledger.save(new CustomerLedgerEntry(owner, CustomerLedgerEntry.ADJUSTMENT, oldTotal.negate(),
                    null, number, "Order " + number + " moved to " + target.getName(), null));
            ledger.save(new CustomerLedgerEntry(target, CustomerLedgerEntry.ADJUSTMENT, newTotal,
                    null, number, "Order " + number + " moved from " + owner.getName(), null));
        } else if (newTotal.compareTo(oldTotal) != 0) {
            ledger.save(new CustomerLedgerEntry(target, CustomerLedgerEntry.ADJUSTMENT,
                    newTotal.subtract(oldTotal), null, number, "Order " + number + " edited", null));
        }

        invoice.revise(target, newTotal, notes);
        invoice.clearLines();
        addLines(invoice, itemRequests);
        return InvoiceResponse.from(invoice);
    }

    /**
     * Deletes an order that has no payments. A reversing ADJUSTMENT row removes its amount from the
     * customer balance, so the ledger still shows what happened.
     */
    @DeleteMapping("/{id}/invoices/{invoiceId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteInvoice(@PathVariable("id") Long id, @PathVariable("invoiceId") Long invoiceId) {
        Customer owner = customers.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        CustomerInvoice invoice = invoices.findById(invoiceId)
            .filter(found -> found.getCustomer().getId().equals(owner.getId()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found"));

        if (invoice.getPaidAmount().signum() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An order with payments cannot be deleted");
        }

        String number = invoice.getInvoiceNumber();
        ledger.save(new CustomerLedgerEntry(owner, CustomerLedgerEntry.ADJUSTMENT,
                invoice.getTotalAmount().negate(), null, number, "Order " + number + " deleted", null));
        invoices.delete(invoice);
    }

    /**
     * Records a payment against the customer's balance. The payment reduces the total balance and
     * settles the oldest unpaid invoices first; any remainder reduces the balance only (for example
     * an opening balance). The customer row is locked so two concurrent payments cannot both pass
     * the overpayment check.
     */
    @PostMapping("/{id}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CustomerResponse recordPayment(
            @PathVariable("id") Long id,
            @Valid @RequestBody PaymentRequest request) {

        Customer customer = customers.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));

        if (!customer.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer is inactive");
        }

        BigDecimal balance = balanceOf(id);
        if (request.amount().compareTo(balance) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Payment exceeds outstanding balance of " + balance.toPlainString());
        }

        BigDecimal remaining = request.amount();
        List<String> applied = new ArrayList<>();
        for (CustomerInvoice invoice : invoices.findUnpaidForCustomer(id)) {
            if (remaining.signum() <= 0) break;
            BigDecimal portion = remaining.min(invoice.getDueAmount());
            invoice.applyPayment(portion);
            remaining = remaining.subtract(portion);
            applied.add(invoice.getInvoiceNumber() + ": " + portion.toPlainString());
        }

        ledger.save(new CustomerLedgerEntry(customer, CustomerLedgerEntry.PAYMENT,
                request.amount(), clean(request.paymentMode()), clean(request.reference()),
                clean(request.remarks()), applied.isEmpty() ? null : String.join(", ", applied)));
        return CustomerResponse.from(customer, balanceOf(id));
    }

    /**
     * Payment history across all customers, or for one customer when customerId is given.
     * Dates are inclusive and use the server's time zone. Omitted dates mean no limit.
     */
    @GetMapping("/payments")
    public List<PaymentHistoryResponse> payments(
            @RequestParam(value = "customerId", required = false) Long customerId,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        LocalDate fromDate = from == null ? LocalDate.of(1970, 1, 1) : from;
        LocalDate toDate = to == null ? LocalDate.of(9999, 12, 31) : to;
        if (fromDate.isAfter(toDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' date must be on or before 'to' date");
        }

        ZoneId zone = ZoneId.systemDefault();
        OffsetDateTime start = fromDate.atStartOfDay(zone).toOffsetDateTime();
        OffsetDateTime end = toDate.plusDays(1).atStartOfDay(zone).toOffsetDateTime();

        List<CustomerLedgerEntry> entries = customerId == null
            ? ledger.findPaymentsBetween(start, end)
            : ledger.findPaymentsForCustomerBetween(customerId, start, end);

        return entries.stream().map(PaymentHistoryResponse::from).toList();
    }

    private Customer find(Long id) {
        return customers.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
    }

    private BigDecimal balanceOf(Long id) {
        return ledger.outstandingBalance(id);
    }

    private List<InvoiceLineRequest> validatedItems(InvoiceRequest request) {
        List<InvoiceLineRequest> items = request.items() == null ? List.of() : request.items();
        if (!items.isEmpty()) {
            BigDecimal itemsTotal = items.stream()
                .map(InvoiceLineRequest::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
            if (itemsTotal.compareTo(request.amount()) != 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Item totals must add up to the order amount");
            }
        }
        return items;
    }

    private void addLines(CustomerInvoice invoice, List<InvoiceLineRequest> items) {
        int lineNo = 1;
        for (InvoiceLineRequest item : items) {
            InvoiceLine line = new InvoiceLine(invoice, lineNo++, item);
            line.setUnitCost(unitCostFor(item.sku(), item.unitName()));
            invoice.addLine(line);
        }
    }

    /**
     * Cost of one sold unit, taken from the product's purchase price. Returns null when the product
     * or the price is unknown, so the dashboard can report the line as "cost unknown".
     */
    private BigDecimal unitCostFor(String sku, String unitName) {
        if (sku == null || sku.isBlank()) return null;
        Optional<Product> found = products.findBySkuIgnoreCase(sku.trim());
        if (found.isEmpty()) return null;
        Product product = found.get();
        if (unitName == null || unitName.isBlank() || unitName.equalsIgnoreCase(product.getUnit())) {
            return product.getPurchasePrice();
        }
        return productUnits.findByProductIdOrderByBaseQuantityAsc(product.getId()).stream()
            .filter(unit -> unitName.equalsIgnoreCase(unit.getUnitName()))
            .findFirst()
            .map(unit -> unit.getPurchasePrice() != null
                ? unit.getPurchasePrice()
                : product.getPurchasePrice() == null || unit.getBaseQuantity() == null
                    ? null
                    : product.getPurchasePrice().multiply(unit.getBaseQuantity()))
            .orElse(null);
    }

    private String nextInvoiceNumber() {
        long next = invoices.count() + 1;
        String candidate;
        do {
            candidate = String.format("INV%02d", next++);
        } while (invoices.existsByInvoiceNumber(candidate));
        return candidate;
    }

    private List<CustomerResponse> withBalances(List<Customer> list) {
        Map<Long, BigDecimal> balances = new HashMap<>();
        for (Object[] row : ledger.outstandingBalancesByCustomer()) {
            balances.put((Long) row[0], (BigDecimal) row[1]);
        }
        return list.stream()
            .map(c -> CustomerResponse.from(c, balances.getOrDefault(c.getId(), BigDecimal.ZERO)))
            .toList();
    }

    private void ensurePhoneAvailable(String phone, Long currentId) {
        Optional<Customer> existing = customers.findFirstByPhone(phone);

        if (existing.isEmpty() || existing.get().getId().equals(currentId)) {
            return;
        }

        String message = existing.get().isActive()
            ? "Phone number already belongs to another customer"
            : "Phone number belongs to an inactive customer. Activate it from the inactive list instead.";

        throw new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static void apply(Customer customer, CustomerRequest request) {
        customer.setName(request.name().trim());
        customer.setPhone(request.phone().trim());
        customer.setEmail(clean(request.email()));
        customer.setGstin(upperOrNull(request.gstin()));
        customer.setCustomerType(request.customerType() == null ? "RETAIL" : request.customerType());
        customer.setAddress(clean(request.address()));
        customer.setCity(clean(request.city()));
        customer.setState(clean(request.state()));
        customer.setPincode(clean(request.pincode()));
        customer.setCreditLimit(request.creditLimit());
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String upperOrNull(String value) {
        String cleaned = clean(value);
        return cleaned == null ? null : cleaned.toUpperCase();
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleStatus(ResponseStatusException ex) {
        String message = ex.getReason() != null ? ex.getReason() : ex.getStatusCode().toString();
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", message));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
            .findFirst()
            .map(FieldError::getDefaultMessage)
            .orElse("Invalid customer details");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}
