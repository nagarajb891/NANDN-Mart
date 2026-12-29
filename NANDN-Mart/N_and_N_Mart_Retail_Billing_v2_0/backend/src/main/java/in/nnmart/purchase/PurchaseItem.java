
package in.nnmart.purchase;

import java.math.BigDecimal;

import jakarta.persistence.*;
import in.nnmart.product.Product;
import in.nnmart.product.ProductUnit;

@Entity
@Table(name = "purchase_items")
public class PurchaseItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "purchase_id", nullable = false)
    private Purchase purchase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_unit_id")
    private ProductUnit productUnit;

    @Column(nullable = false, length = 40)
    private String unitName;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantity;

    @Column(nullable = false, precision = 14, scale = 6)
    private BigDecimal baseQuantity;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal purchasePrice;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal lineTotal;
    
    @Column(precision = 5, scale = 2)
    private BigDecimal gstRate = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2)
    private BigDecimal gstAmount = BigDecimal.ZERO;

    protected PurchaseItem() {
    }

    public Long getId() { return id; }

    @com.fasterxml.jackson.annotation.JsonIgnore
    public Purchase getPurchase() { return purchase; }
    public void setPurchase(Purchase value) { purchase = value; }

    @com.fasterxml.jackson.annotation.JsonIgnore
    public Product getProduct() { return product; }
    
    public Long getProductId() {
        return product.getId();
    }

    public String getProductName() {
        return product.getName();
    }
    public void setProduct(Product value) { product = value; }
    
    @com.fasterxml.jackson.annotation.JsonIgnore
    public ProductUnit getProductUnit() { return productUnit; }
    public void setProductUnit(ProductUnit value) { productUnit = value; }

    public String getUnitName() { return unitName; }
    public void setUnitName(String value) { unitName = value; }

    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal value) { quantity = value; }

    public BigDecimal getBaseQuantity() { return baseQuantity; }
    public void setBaseQuantity(BigDecimal value) { baseQuantity = value; }

    public BigDecimal getPurchasePrice() { return purchasePrice; }
    public void setPurchasePrice(BigDecimal value) { purchasePrice = value; }

    public BigDecimal getLineTotal() { return lineTotal; }
    
    
    public void setLineTotal(BigDecimal value) { lineTotal = value; }
    
    public BigDecimal getGstRate() {
        return gstRate;
    }

    public void setGstRate(BigDecimal gstRate) {
        this.gstRate = gstRate;
    }

    public BigDecimal getGstAmount() {
        return gstAmount;
    }

    public void setGstAmount(BigDecimal gstAmount) {
        this.gstAmount = gstAmount;
    }
}
