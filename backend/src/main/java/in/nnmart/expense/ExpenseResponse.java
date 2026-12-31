package in.nnmart.expense;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ExpenseResponse(
    Long id,
    LocalDate expenseDate,
    Long categoryId,
    String categoryName,
    Long recurringExpenseId,
    BigDecimal amount,
    String paidTo,
    Expense.PaymentMethod paymentMethod,
    Expense.PaymentStatus paymentStatus,
    String description,
    boolean hasReceipt,
    String recordedBy,
    Instant recordedAt,
    String updatedBy,
    Instant updatedAt) {

    public static ExpenseResponse from(Expense expense) {
        return new ExpenseResponse(
            expense.getId(),
            expense.getExpenseDate(),
            expense.getCategory().getId(),
            expense.getCategory().getName(),
            expense.getRecurringExpense() != null ? expense.getRecurringExpense().getId() : null,
            expense.getAmount(),
            expense.getPaidTo(),
            expense.getPaymentMethod(),
            expense.getPaymentStatus(),
            expense.getDescription(),
            expense.getReceiptFileName() != null,
            expense.getRecordedBy(),
            expense.getRecordedAt(),
            expense.getUpdatedBy(),
            expense.getUpdatedAt());
    }
}
