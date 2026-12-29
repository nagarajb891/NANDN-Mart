
package in.nnmart.supplier;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    List<Supplier> findByActiveTrueOrderByNameAsc();

    List<Supplier> findByActiveFalseOrderByNameAsc();

    Optional<Supplier> findFirstByPhone(String phone);
}
