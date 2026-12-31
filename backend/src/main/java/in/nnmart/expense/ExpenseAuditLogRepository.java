package in.nnmart.expense;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ExpenseAuditLogRepository extends JpaRepository<ExpenseAuditLog, Long> {

    List<ExpenseAuditLog> findByExpenseIdOrderByOccurredAtDesc(Long expenseId);
}
