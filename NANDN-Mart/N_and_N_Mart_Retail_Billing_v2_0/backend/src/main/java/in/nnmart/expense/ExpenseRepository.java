package in.nnmart.expense;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ExpenseRepository extends JpaRepository<Expense, Long>, JpaSpecificationExecutor<Expense> {

    Optional<Expense> findByIdAndDeletedFalse(Long id);

    List<Expense> findByDeletedFalseAndExpenseDateBetween(LocalDate from, LocalDate to);

    List<Expense> findByDeletedFalseAndPaymentStatus(Expense.PaymentStatus status);
}
