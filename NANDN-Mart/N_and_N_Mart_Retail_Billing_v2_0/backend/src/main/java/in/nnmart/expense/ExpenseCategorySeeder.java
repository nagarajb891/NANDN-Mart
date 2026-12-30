package in.nnmart.expense;

import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class ExpenseCategorySeeder implements ApplicationRunner {

    private static final List<String> DEFAULT_CATEGORIES = List.of(
        "Rent",
        "Salary",
        "Electricity",
        "Transportation",
        "Packaging",
        "Maintenance",
        "Cleaning",
        "Internet & Phone",
        "Loading & Unloading",
        "Marketing",
        "Office Expenses",
        "Other");

    private final ExpenseCategoryRepository categories;

    public ExpenseCategorySeeder(ExpenseCategoryRepository categories) {
        this.categories = categories;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (categories.count() > 0) {
            return;
        }
        DEFAULT_CATEGORIES.forEach(name -> categories.save(new ExpenseCategory(name)));
    }
}
