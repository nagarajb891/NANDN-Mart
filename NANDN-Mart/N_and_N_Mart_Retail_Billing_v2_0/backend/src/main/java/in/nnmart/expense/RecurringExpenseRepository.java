package in.nnmart.expense;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RecurringExpenseRepository extends JpaRepository<RecurringExpense, Long> {

    List<RecurringExpense> findByActiveTrueOrderByNameAsc();

    Optional<RecurringExpense> findByIdAndActiveTrue(Long id);
}
