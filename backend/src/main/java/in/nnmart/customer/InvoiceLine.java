package in.nnmart.customer;

import java.math.BigDecimal;

import jakarta.persistence.*;
import in.nnmart.product.Product;

@Entity
@Table(name = "order_items")
public class InvoiceLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private CustomerInvoice invoice;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    @Column(nullable = false, length = 150)
    private String productName;

    @Column(length = 60)
    private String sku;

    @Column(length = 40)
    private String unitName;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantity;

    @Column(precision = 14, scale = 3)
    private BigDecimal baseQuantity;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal unitPrice;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal discount;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal lineTotal;

    @Column(precision = 5, scale = 2)
    private BigDecimal gstRate;

    @Column(precision = 14, scale = 2)
    private BigDecimal gstAmount;

    @Column(precision = 12, scale = 2)
    private BigDecimal unitCost;

    protected InvoiceLine() {}

    public InvoiceLine(CustomerInvoice invoice, int lineNo, InvoiceLineRequest request) {
        this(invoice, lineNo, request, null, request.baseQuantity());
    }

    public InvoiceLine(CustomerInvoice invoice, int lineNo, InvoiceLineRequest request, Product product, BigDecimal baseQuantity) {
        this.invoice = invoice;
        this.product = product;
        this.lineNo = lineNo;
        this.productName = request.productName().trim();
        this.sku = request.sku();
        this.unitName = request.unitName();
        this.quantity = request.quantity();
        this.baseQuantity = baseQuantity;
        this.unitPrice = request.unitPrice();
        this.discount = request.discount();
        this.lineTotal = request.lineTotal();
        this.gstRate = request.gstRate() == null ? BigDecimal.ZERO : request.gstRate();
        this.gstAmount = request.gstAmount() == null ? BigDecimal.ZERO : request.gstAmount();
    }

    public Long getId() { return id; }
    public int getLineNo() { return lineNo; }
    public String getProductName() { return productName; }
    public String getSku() { return sku; }
    public Long getProductId() { return product == null ? null : product.getId(); }
    public Product getProduct() { return product; }
    public void setProduct(Product product) { this.product = product; }
    public BigDecimal getBaseQuantity() { return baseQuantity; }
    public void setBaseQuantity(BigDecimal baseQuantity) { this.baseQuantity = baseQuantity; }
    public String getUnitName() { return unitName; }
    public BigDecimal getQuantity() { return quantity; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public BigDecimal getDiscount() { return discount; }
    public BigDecimal getLineTotal() { return lineTotal; }
    public BigDecimal getGstRate() { return gstRate == null ? BigDecimal.ZERO : gstRate; }
    public BigDecimal getGstAmount() { return gstAmount == null ? BigDecimal.ZERO : gstAmount; }
    public BigDecimal getUnitCost() { return unitCost; }
    public void setUnitCost(BigDecimal unitCost) { this.unitCost = unitCost; }
}
