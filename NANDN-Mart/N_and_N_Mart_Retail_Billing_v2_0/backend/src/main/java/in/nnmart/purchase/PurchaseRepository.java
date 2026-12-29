
package in.nnmart.purchase;

import java.util.List;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PurchaseRepository extends JpaRepository<Purchase, Long> {

    @EntityGraph(attributePaths = "supplier")
    List<Purchase> findAllByOrderByCreatedAtDesc();

    boolean existsByPurchaseNumber(String purchaseNumber);
}
