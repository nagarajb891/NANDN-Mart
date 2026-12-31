package in.nnmart.expense;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RecurringPaymentRequest(
    @NotNull(message = "Paid on date is required")
    LocalDate paidOn,

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be more than zero")
    BigDecimal amount,

    @NotNull(message = "Payment method is required")
    Expense.PaymentMethod paymentMethod,

    @NotNull(message = "Payment status is required")
    Expense.PaymentStatus paymentStatus) {
}
