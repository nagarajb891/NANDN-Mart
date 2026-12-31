package in.nnmart.inventory;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import jakarta.persistence.*;
import in.nnmart.product.Product;
@Entity @Table(name="stock_movements")
public class StockMovement {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="product_id",nullable=false) private Product product;
 @Column(nullable=false,length=30) private String movementType;
 @Column(nullable=false,precision=14,scale=3) private BigDecimal quantityBase;
 @Column(nullable=false,precision=14,scale=3) private BigDecimal previousStock;
 @Column(nullable=false,precision=14,scale=3) private BigDecimal newStock;
 @Column(nullable=false,length=300) private String reason;
 @Column(nullable=false) private OffsetDateTime createdAt=OffsetDateTime.now();
 @Column(precision=14,scale=3) private BigDecimal physicalPreviousStock;
 @Column(precision=14,scale=3) private BigDecimal physicalNewStock;
 @Column(precision=14,scale=3) private BigDecimal physicalQuantity;
 @Column(precision=14,scale=3) private BigDecimal difference;
 @Column(length=80) private String performedBy;
 @Column(length=20) private String stockCondition;
 protected StockMovement() {}
 public StockMovement(Product p,String type,BigDecimal qty,BigDecimal previous,BigDecimal next,String reason){product=p;movementType=type;quantityBase=qty;previousStock=previous;newStock=next;this.reason=reason;}
 public Long getId(){return id;} public Long getProductId(){return product.getId();} public String getProductName(){return product.getName();} public String getProductUnit(){return product.getUnit();}
 public String getMovementType(){return movementType;} public BigDecimal getQuantityBase(){return quantityBase;}
 public BigDecimal getPreviousStock(){return previousStock;} public BigDecimal getNewStock(){return newStock;}
 public String getReason(){return reason;} public OffsetDateTime getCreatedAt(){return createdAt;}
 public BigDecimal getPhysicalPreviousStock(){return physicalPreviousStock;} public BigDecimal getPhysicalNewStock(){return physicalNewStock;}
 public BigDecimal getPhysicalQuantity(){return physicalQuantity;} public BigDecimal getDifference(){return difference;}
 public String getPerformedBy(){return performedBy;} public String getStockCondition(){return stockCondition;}
 public void setAdjustmentDetails(BigDecimal physicalPrevious, BigDecimal physicalNew, BigDecimal physicalCount, BigDecimal delta, String actor, String condition, OffsetDateTime date){physicalPreviousStock=physicalPrevious;physicalNewStock=physicalNew;physicalQuantity=physicalCount;difference=delta;performedBy=actor;stockCondition=condition;if(date!=null)createdAt=date;}
}
