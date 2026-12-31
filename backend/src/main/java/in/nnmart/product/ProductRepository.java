package in.nnmart.product;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ProductRepository extends JpaRepository<Product, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);

    List<Product> findByActiveTrueOrderByNameAsc();
    List<Product> findByActiveFalseOrderByNameAsc();
    Optional<Product> findBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);
    boolean existsByBarcodeIgnoreCase(String barcode);
    boolean existsByBarcodeIgnoreCaseAndIdNot(String barcode, Long id);
    @Query("SELECT CASE WHEN COUNT(p) > 0 THEN true ELSE false END FROM Product p WHERE LOWER(TRIM(p.category)) = LOWER(TRIM(:category))")
    boolean existsByCategoryIgnoreCase(@Param("category") String category);

    @Query("SELECT DISTINCT TRIM(p.category) FROM Product p WHERE p.category IS NOT NULL AND TRIM(p.category) <> ''")
    List<String> findDistinctCategoryNames();

    @org.springframework.data.jpa.repository.Modifying
    @Query("UPDATE Product p SET p.category = :newName WHERE LOWER(TRIM(p.category)) = LOWER(TRIM(:oldName))")
    int renameCategory(@Param("oldName") String oldName, @Param("newName") String newName);
}
