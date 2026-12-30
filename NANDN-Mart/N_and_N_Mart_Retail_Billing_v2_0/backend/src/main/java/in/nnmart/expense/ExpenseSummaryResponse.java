package in.nnmart.expense;

import java.math.BigDecimal;
import java.util.List;

public record ExpenseSummaryResponse(
    String month,
    BigDecimal monthTotal,
    BigDecimal todayTotal,
    BigDecimal pendingTotal,
    long transactionCount,
    List<CategoryTotal> byCategory,
    List<PaymentMethodTotal> byPaymentMethod) {

    public record CategoryTotal(Long categoryId, String categoryName, BigDecimal total) {
    }

    public record PaymentMethodTotal(Expense.PaymentMethod method, BigDecimal total) {
    }

    public record MonthTotal(int month, String name, BigDecimal total, long transactionCount) {
    }
}
