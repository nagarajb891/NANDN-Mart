package in.nnmart.returns;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import in.nnmart.customer.Customer;
import in.nnmart.customer.CustomerInvoice;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "order_returns", uniqueConstraints = {
    @UniqueConstraint(name = "uk_customer_return_number", columnNames = "return_number"),
    @UniqueConstraint(name = "uk_customer_return_request_key", columnNames = "request_key")
})
public class CustomerReturn {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "return_number", nullable = false, length = 32)
    private String returnNumber;

    @Column(name = "request_key", nullable = false, length = 36)
    private String requestKey;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private CustomerInvoice invoice;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Column(nullable = false, length = 20)
    private String invoiceNumber;

    @Column(nullable = false, length = 150)
    private String customerName;

    @Column(nullable = false, length = 20)
    private String customerPhone;

    @Column(nullable = false)
    private LocalDate returnDate;

    @Column(nullable = false, length = 300)
    private String reason;

    @Column(nullable = false, length = 16)
    private String financialAdjustmentType;

    @Column(length = 100)
    private String financialReference;

    @Column(precision = 14, scale = 2)
    private BigDecimal financialAmount = BigDecimal.ZERO;

    @Column(nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @OneToMany(mappedBy = "customerReturn", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("id ASC")
    private List<CustomerReturnLine> lines = new ArrayList<>();

    protected CustomerReturn() {}

    public CustomerReturn(String returnNumber, String requestKey, CustomerInvoice invoice, Customer customer,
            LocalDate returnDate, String reason, String adjustmentType, String financialReference, BigDecimal financialAmount) {
        this.returnNumber = returnNumber;
        this.requestKey = requestKey;
        this.invoice = invoice;
        this.customer = customer;
        this.invoiceNumber = invoice.getInvoiceNumber();
        this.customerName = customer.getName();
        this.customerPhone = customer.getPhone();
        this.returnDate = returnDate;
        this.reason = reason;
        this.financialAdjustmentType = adjustmentType;
        this.financialReference = financialReference;
        this.financialAmount = financialAmount == null ? BigDecimal.ZERO : financialAmount;
    }

    public void addLine(CustomerReturnLine line) { lines.add(line); }
    public Long getId() { return id; }
    public String getReturnNumber() { return returnNumber; }
    public String getRequestKey() { return requestKey; }
    public CustomerInvoice getInvoice() { return invoice; }
    public Customer getCustomer() { return customer; }
    public String getInvoiceNumber() { return invoiceNumber; }
    public String getCustomerName() { return customerName; }
    public String getCustomerPhone() { return customerPhone; }
    public LocalDate getReturnDate() { return returnDate; }
    public String getReason() { return reason; }
    public String getFinancialAdjustmentType() { return financialAdjustmentType; }
    public String getFinancialReference() { return financialReference; }
    public BigDecimal getFinancialAmount() { return financialAmount; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public List<CustomerReturnLine> getLines() { return lines; }
}
