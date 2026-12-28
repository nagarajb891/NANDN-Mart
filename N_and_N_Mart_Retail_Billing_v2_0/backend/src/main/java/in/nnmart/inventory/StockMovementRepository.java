package in.nnmart.inventory;

import java.util.List;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockMovementRepository
        extends JpaRepository<StockMovement, Long> {
	
	@EntityGraph(attributePaths = "product")
    List<StockMovement> findTop200ByOrderByCreatedAtDesc();
	
	@EntityGraph(attributePaths = "product")
    List<StockMovement> findByProduct_IdOrderByCreatedAtDesc(Long productId);
}