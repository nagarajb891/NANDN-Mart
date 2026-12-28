package in.nnmart.product;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ProductUnitRepository extends JpaRepository<ProductUnit,Long> {
    List<ProductUnit> findByProductIdOrderByBaseQuantityAsc(Long productId);
    boolean existsByProductIdAndUnitNameIgnoreCase(Long productId,String unitName);
}
