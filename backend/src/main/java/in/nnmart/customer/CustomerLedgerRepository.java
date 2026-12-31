package in.nnmart.customer;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerLedgerRepository extends JpaRepository<CustomerLedgerEntry, Long> {

    List<CustomerLedgerEntry> findByCustomer_IdOrderByCreatedAtAscIdAsc(Long customerId);

    @Query("""
            SELECT COALESCE(SUM(CASE WHEN e.entryType = 'PAYMENT' THEN -e.amount ELSE e.amount END), 0)
            FROM CustomerLedgerEntry e
            WHERE e.customer.id = :customerId
            """)
    BigDecimal outstandingBalance(@Param("customerId") Long customerId);

    @Query("""
            SELECT e.customer.id, COALESCE(SUM(CASE WHEN e.entryType = 'PAYMENT' THEN -e.amount ELSE e.amount END), 0)
            FROM CustomerLedgerEntry e
            GROUP BY e.customer.id
            """)
    List<Object[]> outstandingBalancesByCustomer();

    @Query("""
            SELECT e FROM CustomerLedgerEntry e JOIN FETCH e.customer c
            WHERE e.entryType = 'PAYMENT' AND e.createdAt >= :from AND e.createdAt < :to
            ORDER BY e.createdAt DESC, e.id DESC
            """)
    List<CustomerLedgerEntry> findPaymentsBetween(@Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to);

    @Query("""
            SELECT e FROM CustomerLedgerEntry e JOIN FETCH e.customer c
            WHERE e.entryType = 'PAYMENT' AND c.id = :customerId
              AND e.createdAt >= :from AND e.createdAt < :to
            ORDER BY e.createdAt DESC, e.id DESC
            """)
    List<CustomerLedgerEntry> findPaymentsForCustomerBetween(@Param("customerId") Long customerId,
            @Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to);
}
