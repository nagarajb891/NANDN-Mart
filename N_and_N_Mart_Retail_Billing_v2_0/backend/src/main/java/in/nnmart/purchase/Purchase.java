
package in.nnmart.purchase;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

import jakarta.persistence.*;
import in.nnmart.supplier.Supplier;

@Entity
@Table(name = "purchases")
public class Purchase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String purchaseNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "supplier_id", nullable = false)
    private Supplier supplier;

    @Column(length = 100)
    private String supplierInvoiceNumber;

    @Column(nullable = false)
    private LocalDate purchaseDate;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal discount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal gstAmount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal grandTotal = BigDecimal.ZERO;

    @Column(nullable = false, length = 20)
    private String status = "DRAFT";
    
    @Column(length = 500)
    private String cancellationReason;

    private OffsetDateTime createdAt = OffsetDateTime.now();

    private OffsetDateTime receivedAt;

    protected Purchase() {
    }

    public Long getId() { return id; }

    public String getPurchaseNumber() { return purchaseNumber; }
    public void setPurchaseNumber(String value) { purchaseNumber = value; }

    public Supplier getSupplier() { return supplier; }
    public void setSupplier(Supplier value) { supplier = value; }

    public String getSupplierInvoiceNumber() { return supplierInvoiceNumber; }
    public void setSupplierInvoiceNumber(String value) { supplierInvoiceNumber = value; }

    public LocalDate getPurchaseDate() { return purchaseDate; }
    public void setPurchaseDate(LocalDate value) { purchaseDate = value; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal value) { subtotal = value; }

    public BigDecimal getDiscount() { return discount; }
    public void setDiscount(BigDecimal value) { discount = value; }

    public BigDecimal getGstAmount() { return gstAmount; }
    public void setGstAmount(BigDecimal value) { gstAmount = value; }

    public BigDecimal getGrandTotal() { return grandTotal; }
    public void setGrandTotal(BigDecimal value) { grandTotal = value; }

    public String getStatus() { return status; }
    public void setStatus(String value) { status = value; }

    public OffsetDateTime getCreatedAt() { return createdAt; }

    public OffsetDateTime getReceivedAt() { return receivedAt; }
    public void setReceivedAt(OffsetDateTime value) { receivedAt = value; }
    
    public String getCancellationReason() {
        return cancellationReason;
    }

    public void setCancellationReason(String value) {
        cancellationReason = value;
    }
}
