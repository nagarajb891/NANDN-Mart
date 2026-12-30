package in.nnmart.expense;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ExpenseCategoryRepository extends JpaRepository<ExpenseCategory, Long> {

    List<ExpenseCategory> findByActiveTrueOrderByIdAsc();

    Optional<ExpenseCategory> findByNameIgnoreCase(String name);
}
