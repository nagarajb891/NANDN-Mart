
package in.nnmart.inventory;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface InventoryBatchRepository
        extends JpaRepository<InventoryBatch, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT b
        FROM InventoryBatch b
        WHERE b.product.id = :productId
          AND b.remainingQuantity > 0
        ORDER BY b.receivedAt ASC, b.id ASC
        """)
    List<InventoryBatch> findAvailableBatchesFIFO(
            @Param("productId") Long productId);
    boolean existsByProduct_Id(Long productId);
}
