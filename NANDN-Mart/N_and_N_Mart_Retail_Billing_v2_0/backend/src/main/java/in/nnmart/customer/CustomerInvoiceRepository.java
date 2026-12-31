package in.nnmart.customer;

import java.time.OffsetDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerInvoiceRepository extends JpaRepository<CustomerInvoice, Long> {

    List<CustomerInvoice> findByCustomer_IdOrderByCreatedAtAscIdAsc(Long customerId);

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
