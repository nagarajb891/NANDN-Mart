package in.nnmart.returns;

import java.math.BigDecimal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerReturnLineRepository extends JpaRepository<CustomerReturnLine, Long> {
    @Query("SELECT COALESCE(SUM(l.returnedQuantity), 0) FROM CustomerReturnLine l WHERE l.originalInvoiceLineId = :lineId")
    BigDecimal sumReturnedQuantity(@Param("lineId") Long lineId);

    boolean existsByOriginalInvoiceLineIdIn(java.util.Collection<Long> lineIds);
}
