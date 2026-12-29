package in.nnmart.customer;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.*;

/**
 * One row per money movement on a customer's account.
 * OPENING_BALANCE and INVOICE increase what the customer owes; PAYMENT decreases it.
 * ADJUSTMENT is a signed change made when an invoice is edited (negative when it reduces the balance).
 */
@Entity
@Table(name = "customer_ledger_entries")
public class CustomerLedgerEntry {

    public static final String OPENING_BALANCE = "OPENING_BALANCE";
    public static final String INVOICE = "INVOICE";
    public static final String PAYMENT = "PAYMENT";
    public static final String ADJUSTMENT = "ADJUSTMENT";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Column(nullable = false, length = 30)
    private String entryType;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(length = 20)
    private String paymentMode;

    @Column(length = 100)
    private String reference;

    @Column(length = 300)
    private String remarks;

    /** For PAYMENT rows: which invoices the payment settled, e.g. "INV01: 50.00, INV02: 100.00". */
    @Column(length = 300)
    private String allocation;

    @Column(nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    protected CustomerLedgerEntry() {}

    public CustomerLedgerEntry(Customer customer, String entryType, BigDecimal amount,
            String paymentMode, String reference, String remarks, String allocation) {
        this.customer = customer;
        this.entryType = entryType;
        this.amount = amount;
        this.paymentMode = paymentMode;
        this.reference = reference;
        this.remarks = remarks;
        this.allocation = allocation;
    }

    public Long getId() { return id; }
    @JsonIgnore
    public Customer getCustomer() { return customer; }
    public String getEntryType() { return entryType; }
    public BigDecimal getAmount() { return amount; }
    public String getPaymentMode() { return paymentMode; }
    public String getReference() { return reference; }
    public String getRemarks() { return remarks; }
    public String getAllocation() { return allocation; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
