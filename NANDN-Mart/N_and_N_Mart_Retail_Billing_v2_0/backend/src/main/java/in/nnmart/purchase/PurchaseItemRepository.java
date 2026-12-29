
package in.nnmart.purchase;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PurchaseItemRepository
        extends JpaRepository<PurchaseItem, Long> {
	
	@EntityGraph(attributePaths = {"product", "productUnit"})
    List<PurchaseItem> findByPurchase_IdOrderByIdAsc(Long purchaseId);
}
