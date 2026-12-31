package in.nnmart.billingdraft;

import java.util.Optional;
import java.util.List;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BillingDraftRepository extends JpaRepository<BillingDraft, String> {
    Optional<BillingDraft> findBySessionId(String sessionId);
    List<BillingDraft> findAllByOrderByUpdatedAtDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT draft FROM BillingDraft draft WHERE draft.sessionId = :sessionId")
    Optional<BillingDraft> findBySessionIdForUpdate(@Param("sessionId") String sessionId);
}
