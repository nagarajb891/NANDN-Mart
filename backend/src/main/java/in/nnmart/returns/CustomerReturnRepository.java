package in.nnmart.returns;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerReturnRepository extends JpaRepository<CustomerReturn, Long> {
    Optional<CustomerReturn> findByRequestKey(String requestKey);
    List<CustomerReturn> findAllByOrderByCreatedAtDesc();
    boolean existsByInvoice_Id(Long invoiceId);
}
