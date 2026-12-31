package in.nnmart.expense;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ExpenseRequest(
    @NotNull(message = "Expense date is required")
    LocalDate expenseDate,

    @NotNull(message = "Category is required")
    Long categoryId,

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be more than zero")
    @DecimalMax(value = "9999999999.99", message = "Amount is too large")
    BigDecimal amount,

    @Size(max = 150, message = "Paid to is too long")
    String paidTo,

    @NotNull(message = "Payment method is required")
    Expense.PaymentMethod paymentMethod,

    @NotNull(message = "Payment status is required")
    Expense.PaymentStatus paymentStatus,

    @Size(max = 500, message = "Description is too long")
    String description) {
}
