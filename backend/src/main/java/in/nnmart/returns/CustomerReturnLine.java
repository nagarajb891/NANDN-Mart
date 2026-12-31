package in.nnmart.returns;

import java.math.BigDecimal;
import in.nnmart.product.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "order_return_items")
public class CustomerReturnLine {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "return_id", nullable = false)
    private CustomerReturn customerReturn;

    @Column(nullable = false)
    private Long originalInvoiceLineId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(nullable = false, length = 150)
    private String productName;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal returnedQuantity;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal baseQuantity;

    @Column(nullable = false, length = 20)
    private String condition;

    protected CustomerReturnLine() {}

    public CustomerReturnLine(CustomerReturn customerReturn, Long originalInvoiceLineId, Product product,
            String productName, BigDecimal returnedQuantity, BigDecimal baseQuantity, String condition) {
        this.customerReturn = customerReturn;
        this.originalInvoiceLineId = originalInvoiceLineId;
        this.product = product;
        this.productName = productName;
        this.returnedQuantity = returnedQuantity;
        this.baseQuantity = baseQuantity;
        this.condition = condition;
    }

    public Long getId() { return id; }
    public Long getOriginalInvoiceLineId() { return originalInvoiceLineId; }
    public Long getProductId() { return product.getId(); }
    public String getProductName() { return productName; }
    public BigDecimal getReturnedQuantity() { return returnedQuantity; }
    public BigDecimal getBaseQuantity() { return baseQuantity; }
    public String getCondition() { return condition; }
}
