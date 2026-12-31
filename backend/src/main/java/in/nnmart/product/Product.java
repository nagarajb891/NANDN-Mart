package in.nnmart.product;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
@Table(name = "products", uniqueConstraints = {
    @UniqueConstraint(name = "uk_products_sku", columnNames = "sku")
})
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long id;

    @NotBlank
    @Column(nullable = false, length = 40)
    private String sku;

    @NotBlank
    @Column(nullable = false, length = 160)
    private String name;

    @Column(length = 80)
    private String category;

    @Size(max = 500)
    @Column(length = 500)
    private String description;

    @Size(max = 64)
    @Column(length = 64, unique = true)
    private String barcode;

    @NotBlank
    @Column(nullable = false, length = 20)
    private String unit;

    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal totalStock = BigDecimal.ZERO;

    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal availableStock = BigDecimal.ZERO;

    @DecimalMin("0.00")
    @Column(precision = 14, scale = 3)
    private BigDecimal damagedStock = BigDecimal.ZERO;

    @DecimalMin("0.00")
    @Column(precision = 14, scale = 3)
    private BigDecimal quarantineStock = BigDecimal.ZERO;
    
    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal minimumStock = BigDecimal.ZERO;

    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal purchasePrice = BigDecimal.ZERO;

    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal sellingPrice = BigDecimal.ZERO;

    @NotNull
    @DecimalMin("0.00")
    @DecimalMax("100.00")
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal gstRate = BigDecimal.ZERO;

    @Column(length = 20)
    private String hsnCode;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(nullable = false)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void beforeUpdate() { this.updatedAt = OffsetDateTime.now(); }

    public Long getId() { return id; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getBarcode() { return barcode; }
    public void setBarcode(String barcode) { this.barcode = barcode; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public BigDecimal getTotalStock() { return totalStock; }
    public void setTotalStock(BigDecimal totalStock) { this.totalStock = totalStock; }
    public BigDecimal getAvailableStock() { return availableStock; }
    public void setAvailableStock(BigDecimal availableStock) { this.availableStock = availableStock; }
    public BigDecimal getDamagedStock() { return damagedStock == null ? BigDecimal.ZERO : damagedStock; }
    public void setDamagedStock(BigDecimal damagedStock) { this.damagedStock = damagedStock; }
    public BigDecimal getQuarantineStock() { return quarantineStock == null ? BigDecimal.ZERO : quarantineStock; }
    public void setQuarantineStock(BigDecimal quarantineStock) { this.quarantineStock = quarantineStock; }
    public BigDecimal getPhysicalStock() { return totalStock; }
    public BigDecimal getSaleableStock() { return availableStock; }
    public BigDecimal getMinimumStock() { return minimumStock; }
    public void setMinimumStock(BigDecimal minimumStock) { this.minimumStock = minimumStock; }
    public BigDecimal getPurchasePrice() { return purchasePrice; }
    public void setPurchasePrice(BigDecimal purchasePrice) { this.purchasePrice = purchasePrice; }
    public BigDecimal getSellingPrice() { return sellingPrice; }
    public void setSellingPrice(BigDecimal sellingPrice) { this.sellingPrice = sellingPrice; }
    public BigDecimal getGstRate() { return gstRate; }
    public void setGstRate(BigDecimal gstRate) { this.gstRate = gstRate; }
    public String getHsnCode() { return hsnCode; }
    public void setHsnCode(String hsnCode) { this.hsnCode = hsnCode; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
