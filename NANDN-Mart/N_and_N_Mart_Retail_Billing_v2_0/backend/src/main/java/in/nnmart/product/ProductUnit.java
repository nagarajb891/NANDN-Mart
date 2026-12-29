package in.nnmart.product;

import java.math.BigDecimal;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Table(name="product_units", uniqueConstraints=@UniqueConstraint(name="uk_product_unit_name", columnNames={"product_id","unit_name"}))
public class ProductUnit {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="product_id", nullable=false) private Product product;
    @NotBlank @Column(name="unit_name", nullable=false, length=40) private String unitName;
    @NotBlank @Column(name="unit_type", nullable=false, length=20) private String unitType;
    @NotNull @DecimalMin(value="0.000001") @Column(name="base_quantity", nullable=false, precision=14, scale=6) private BigDecimal baseQuantity;
    @Column(precision=12, scale=2) private BigDecimal purchasePrice;
    @Column(precision=12, scale=2) private BigDecimal sellingPrice;
    public Long getId(){return id;}

    @JsonIgnore
    public Product getProduct(){return product;}

    public void setProduct(Product p){product=p;}
    public String getUnitName(){return unitName;} public void setUnitName(String v){unitName=v;}
    public String getUnitType(){return unitType;} public void setUnitType(String v){unitType=v;}
    public BigDecimal getBaseQuantity(){return baseQuantity;} public void setBaseQuantity(BigDecimal v){baseQuantity=v;}
    public BigDecimal getPurchasePrice(){return purchasePrice;} public void setPurchasePrice(BigDecimal v){purchasePrice=v;}
    public BigDecimal getSellingPrice(){return sellingPrice;} public void setSellingPrice(BigDecimal v){sellingPrice=v;}
}
