package in.nnmart.customer;

import java.util.List;
import java.time.OffsetDateTime;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface CustomerInvoiceRepository extends JpaRepository<CustomerInvoice, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM CustomerInvoice i WHERE i.id = :id")
    java.util.Optional<CustomerInvoice> findByIdForUpdate(@Param("id") Long id);

    List<CustomerInvoice> findByCustomer_IdOrderByCreatedAtAscIdAsc(Long customerId);

    List<CustomerInvoice> findAllByOrderByCreatedAtDesc();

    List<CustomerInvoice> findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtDescIdDesc(
            OffsetDateTime from, OffsetDateTime to);

    boolean existsByInvoiceNumber(String invoiceNumber);

    @Query("""
            SELECT i FROM CustomerInvoice i
            WHERE i.customer.id = :customerId AND i.paidAmount < i.totalAmount
            ORDER BY i.createdAt ASC, i.id ASC
            """)
    List<CustomerInvoice> findUnpaidForCustomer(@Param("customerId") Long customerId);
}
