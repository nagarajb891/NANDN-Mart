package in.nnmart.dashboard;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record DashboardSummary(
        LocalDate from,
        LocalDate to,
        Kpis kpis,
        Comparison previous,
        List<DailyPoint> trend,
        String trendGranularity,
        List<HourPoint> peakHours,
        List<ProductRow> topProducts,
        List<ProductRow> productProfit,
        InventoryInsights inventory,
        List<NamedAmount> collections,
        List<NamedAmount> expenseBreakdown,
        List<DueRow> customerDues,
        List<RecentInvoice> recentInvoices) {

    /**
     * Gross profit and COGS only use lines billed with a cost snapshot; linesWithoutCost counts the rest.
     * customerDues is the current balance and is not limited to the date range.
     */
    public record Kpis(
            BigDecimal sales,
            long orders,
            BigDecimal averageOrderValue,
            BigDecimal cogs,
            BigDecimal grossProfit,
            BigDecimal expenses,
            BigDecimal netOperatingProfit,
            BigDecimal collected,
            BigDecimal customerDues,
            long linesWithoutCost) {}

    public record Comparison(BigDecimal sales, long orders) {}

    public record DailyPoint(LocalDate date, BigDecimal sales, long orders, BigDecimal grossProfit) {}

    public record HourPoint(int hour, BigDecimal sales, long orders) {}

    public record ProductRow(
            String name,
            String unit,
            BigDecimal quantity,
            BigDecimal revenue,
            BigDecimal cogs,
            BigDecimal grossProfit,
            boolean costKnown) {}

    public record InventoryInsights(
            long activeProducts,
            long outOfStockCount,
            long lowStockCount,
            BigDecimal valuation,
            List<StockAlert> alerts) {}

    public record StockAlert(
            String name,
            String sku,
            String unit,
            BigDecimal availableStock,
            BigDecimal minimumStock,
            String status) {}

    public record NamedAmount(String name, BigDecimal amount) {}

    public record DueRow(Long customerId, String name, String phone, BigDecimal balance) {}

    public record RecentInvoice(
            String invoiceNumber,
            String customerName,
            BigDecimal amount,
            OffsetDateTime createdAt) {}
}
