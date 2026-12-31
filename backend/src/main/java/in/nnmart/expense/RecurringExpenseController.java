package in.nnmart.expense;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/recurring-expenses")
public class RecurringExpenseController {

    private final RecurringExpenseRepository recurring;
    private final ExpenseCategoryRepository categories;
    private final ExpenseService expenses;

    public RecurringExpenseController(RecurringExpenseRepository recurring,
                                      ExpenseCategoryRepository categories,
                                      ExpenseService expenses) {
        this.recurring = recurring;
        this.categories = categories;
        this.expenses = expenses;
    }

    @GetMapping
    public List<RecurringResponse> list() {
        return recurring.findByActiveTrueOrderByNameAsc().stream()
            .map(RecurringResponse::from)
            .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RecurringResponse create(@Valid @RequestBody RecurringRequest request) {
        RecurringExpense item = new RecurringExpense();
        apply(item, request);
        return RecurringResponse.from(recurring.save(item));
    }

    @PutMapping("/{id}")
    public RecurringResponse update(@PathVariable("id") Long id, @Valid @RequestBody RecurringRequest request) {
        RecurringExpense item = find(id);
        apply(item, request);
        return RecurringResponse.from(recurring.save(item));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {
        RecurringExpense item = find(id);
        item.setActive(false);
        recurring.save(item);
    }

    // Records the actual payment as an expense and moves the due date forward when paid.
    @PostMapping("/{id}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public ExpenseResponse recordPayment(@PathVariable("id") Long id,
                                         @Valid @RequestBody RecurringPaymentRequest request,
                                         Authentication auth) {
        return expenses.recordRecurringPayment(id, request, auth.getName());
    }

    private RecurringExpense find(Long id) {
        return recurring.findByIdAndActiveTrue(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recurring expense not found"));
    }

    private void apply(RecurringExpense item, RecurringRequest request) {
        item.setName(request.name().trim());
        item.setCategory(categories.findById(request.categoryId())
            .filter(ExpenseCategory::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active category")));
        item.setExpectedAmount(request.expectedAmount() == null
            ? null
            : request.expectedAmount().setScale(2, RoundingMode.HALF_UP));
        item.setNextDueDate(request.nextDueDate());
    }

    public record RecurringRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 150, message = "Name is too long")
        String name,

        @NotNull(message = "Category is required")
        Long categoryId,

        // Null means the amount varies each month (for example electricity).
        @DecimalMin(value = "0.01", message = "Expected amount must be more than zero")
        BigDecimal expectedAmount,

        @NotNull(message = "Next due date is required")
        LocalDate nextDueDate) {
    }

    public record RecurringResponse(
        Long id,
        String name,
        Long categoryId,
        String categoryName,
        String frequency,
        BigDecimal expectedAmount,
        LocalDate nextDueDate,
        LocalDate lastPaidOn) {

        static RecurringResponse from(RecurringExpense item) {
            return new RecurringResponse(
                item.getId(),
                item.getName(),
                item.getCategory().getId(),
                item.getCategory().getName(),
                item.getFrequency().name(),
                item.getExpectedAmount(),
                item.getNextDueDate(),
                item.getLastPaidOn());
        }
    }
}
