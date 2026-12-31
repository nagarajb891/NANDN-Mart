package in.nnmart.customer;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class CustomerInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String invoiceNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Column(length = 300)
    private String notes;

    @Column(nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column
    private Boolean stockApplied = false;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("lineNo ASC")
    private List<InvoiceLine> lines = new ArrayList<>();

    protected CustomerInvoice() {}

    public CustomerInvoice(Customer customer, String invoiceNumber, BigDecimal totalAmount, String notes) {
        this.customer = customer;
        this.invoiceNumber = invoiceNumber;
        this.totalAmount = totalAmount;
        this.notes = notes;
    }

    public void applyPayment(BigDecimal amount) {
        paidAmount = paidAmount.add(amount);
    }

    public BigDecimal getDueAmount() {
        return totalAmount.subtract(paidAmount);
    }

    public Long getId() { return id; }
    public String getInvoiceNumber() { return invoiceNumber; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public BigDecimal getPaidAmount() { return paidAmount; }
    public String getNotes() { return notes; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public boolean isStockApplied() { return Boolean.TRUE.equals(stockApplied); }
    public void setStockApplied(boolean stockApplied) { this.stockApplied = stockApplied; }
    public Customer getCustomer() { return customer; }
    public List<InvoiceLine> getLines() { return lines; }

    public void addLine(InvoiceLine line) {
        lines.add(line);
    }

    public void clearLines() {
        lines.clear();
    }

    public void revise(Customer newCustomer, BigDecimal newTotal, String newNotes) {
        this.customer = newCustomer;
        this.totalAmount = newTotal;
        this.notes = newNotes;
    }
}
