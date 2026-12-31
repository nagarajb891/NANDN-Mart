
package in.nnmart.inventory;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import jakarta.persistence.*;
import in.nnmart.product.Product;
import in.nnmart.purchase.Purchase;

@Entity
@Table(name = "inventory_batches")
public class InventoryBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_id")
    private Purchase purchase;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantityReceived;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal remainingQuantity;

    @Column(nullable = false, precision = 14, scale = 6)
    private BigDecimal purchasePrice;

    @Column(nullable = false)
    private OffsetDateTime receivedAt = OffsetDateTime.now();

    public InventoryBatch() {
    }

    public Long getId() {
        return id;
    }

    public Product getProduct() {
        return product;
    }

    public void setProduct(Product value) {
        product = value;
    }

    public Purchase getPurchase() {
        return purchase;
    }

    public void setPurchase(Purchase value) {
        purchase = value;
    }

    public BigDecimal getQuantityReceived() {
        return quantityReceived;
    }

    public void setQuantityReceived(BigDecimal value) {
        quantityReceived = value;
    }

    public BigDecimal getRemainingQuantity() {
        return remainingQuantity;
    }

    public void setRemainingQuantity(BigDecimal value) {
        remainingQuantity = value;
    }

    public BigDecimal getPurchasePrice() {
        return purchasePrice;
    }

    public void setPurchasePrice(BigDecimal value) {
        purchasePrice = value;
    }

    public OffsetDateTime getReceivedAt() {
        return receivedAt;
    }
}
