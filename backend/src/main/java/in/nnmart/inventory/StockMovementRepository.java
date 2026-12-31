package in.nnmart.inventory;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockMovementRepository
        extends JpaRepository<StockMovement, Long> {

    @EntityGraph(attributePaths = "product")
    List<StockMovement> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = "product")
    List<StockMovement> findByProduct_IdOrderByCreatedAtDesc(Long productId);

    @EntityGraph(attributePaths = "product")
    List<StockMovement> findByProduct_IdOrderByCreatedAtDesc(Long productId, Pageable pageable);
}