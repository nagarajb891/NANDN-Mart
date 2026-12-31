package in.nnmart.dashboard;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.YearMonth;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import in.nnmart.customer.Customer;
import in.nnmart.customer.CustomerInvoice;
import in.nnmart.customer.CustomerInvoiceRepository;
import in.nnmart.customer.CustomerLedgerEntry;
import in.nnmart.customer.CustomerLedgerRepository;
import in.nnmart.customer.CustomerRepository;
import in.nnmart.customer.InvoiceLine;
import in.nnmart.dashboard.DashboardSummary.Comparison;
import in.nnmart.dashboard.DashboardSummary.DailyPoint;
import in.nnmart.dashboard.DashboardSummary.DueRow;
import in.nnmart.dashboard.DashboardSummary.HourPoint;
import in.nnmart.dashboard.DashboardSummary.InventoryInsights;
import in.nnmart.dashboard.DashboardSummary.Kpis;
import in.nnmart.dashboard.DashboardSummary.NamedAmount;
import in.nnmart.dashboard.DashboardSummary.ProductRow;
import in.nnmart.dashboard.DashboardSummary.RecentInvoice;
import in.nnmart.dashboard.DashboardSummary.StockAlert;
import in.nnmart.expense.Expense;
import in.nnmart.expense.ExpenseRepository;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;

@Service
public class DashboardService {

    private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
    private static final int MAX_DAYS = 36_600;
    private static final int DAILY_TREND_MAX_DAYS = 366;
    private static final int TOP_N = 5;
    private static final int ALERT_LIMIT = 10;
    private static final int RECENT_LIMIT = 10;

    private final CustomerInvoiceRepository invoices;
    private final CustomerLedgerRepository ledger;
    private final CustomerRepository customers;
    private final ExpenseRepository expenses;
    private final ProductRepository products;

    public DashboardService(CustomerInvoiceRepository invoices, CustomerLedgerRepository ledger,
            CustomerRepository customers, ExpenseRepository expenses, ProductRepository products) {
        this.invoices = invoices;
        this.ledger = ledger;
        this.customers = customers;
        this.expenses = expenses;
        this.products = products;
    }

    /** Read-only summary for the inclusive date range in Asia/Kolkata. Both dates default to today. */
    @Transactional(readOnly = true)
    public DashboardSummary summary(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(ZONE);
        LocalDate start = from == null ? today : from;
        LocalDate end = to == null ? today : to;
        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' date must be on or before 'to' date");
        }
        long days = ChronoUnit.DAYS.between(start, end) + 1;
        if (days > MAX_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date range cannot exceed " + MAX_DAYS + " days");
        }

        List<CustomerInvoice> current = invoicesBetween(start, end);
        List<CustomerInvoice> previous = invoicesBetween(start.minusDays(days), start.minusDays(1));

        Map<String, ProductAcc> byProduct = new HashMap<>();
        Totals total = new Totals();
        Map<LocalDate, Totals> byDay = new HashMap<>();
        Map<YearMonth, Totals> byMonth = new HashMap<>();
        Map<Integer, Totals> byHour = new HashMap<>();
        for (CustomerInvoice invoice : current) {
            total.addInvoice(invoice, byProduct);
            ZonedDateTime local = invoice.getCreatedAt().atZoneSameInstant(ZONE);
            byDay.computeIfAbsent(local.toLocalDate(), d -> new Totals()).addInvoice(invoice, null);
            byMonth.computeIfAbsent(YearMonth.from(local), m -> new Totals()).addInvoice(invoice, null);
            byHour.computeIfAbsent(local.getHour(), h -> new Totals()).addInvoice(invoice, null);
        }

        Totals prior = new Totals();
        previous.forEach(invoice -> prior.addInvoice(invoice, null));

        List<DailyPoint> trend = new ArrayList<>();
        boolean monthlyTrend = days > DAILY_TREND_MAX_DAYS;
        if (monthlyTrend) {
            YearMonth lastMonth = YearMonth.from(end);
            for (YearMonth month = YearMonth.from(start); !month.isAfter(lastMonth); month = month.plusMonths(1)) {
                Totals t = byMonth.getOrDefault(month, new Totals());
                trend.add(new DailyPoint(month.atDay(1), money(t.sales), t.orders, money(t.grossProfit)));
            }
        } else {
            for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
                Totals t = byDay.getOrDefault(day, new Totals());
                trend.add(new DailyPoint(day, money(t.sales), t.orders, money(t.grossProfit)));
            }
        }

        List<HourPoint> hours = new ArrayList<>();
        for (int hour = 0; hour < 24; hour++) {
            Totals t = byHour.getOrDefault(hour, new Totals());
            hours.add(new HourPoint(hour, money(t.sales), t.orders));
        }

        List<ProductRow> productRows = byProduct.values().stream().map(ProductAcc::toRow).toList();
        List<ProductRow> topProducts = productRows.stream()
            .sorted(Comparator.comparing(ProductRow::revenue).reversed())
            .limit(TOP_N).toList();
        List<ProductRow> productProfit = productRows.stream()
            .sorted(Comparator.comparing(ProductRow::grossProfit).reversed())
            .limit(TOP_N).toList();

        OffsetDateTime startTs = start.atStartOfDay(ZONE).toOffsetDateTime();
        OffsetDateTime endTs = end.plusDays(1).atStartOfDay(ZONE).toOffsetDateTime();
        Map<String, BigDecimal> modes = new TreeMap<>();
        BigDecimal collected = BigDecimal.ZERO;
        for (CustomerLedgerEntry payment : ledger.findPaymentsBetween(startTs, endTs)) {
            String mode = payment.getPaymentMode() == null || payment.getPaymentMode().isBlank()
                ? "OTHER" : payment.getPaymentMode().trim().toUpperCase();
            modes.merge(mode, payment.getAmount(), BigDecimal::add);
            collected = collected.add(payment.getAmount());
        }
        List<NamedAmount> collections = modes.entrySet().stream()
            .map(e -> new NamedAmount(e.getKey(), money(e.getValue())))
            .sorted(Comparator.comparing(NamedAmount::amount).reversed())
            .toList();

        Map<String, BigDecimal> categories = new TreeMap<>();
        BigDecimal expenseTotal = BigDecimal.ZERO;
        for (Expense expense : expenses.findByDeletedFalseAndExpenseDateBetween(start, end)) {
            String category = expense.getCategory() == null ? "Uncategorised" : expense.getCategory().getName();
            categories.merge(category, expense.getAmount(), BigDecimal::add);
            expenseTotal = expenseTotal.add(expense.getAmount());
        }
        List<NamedAmount> expenseBreakdown = categories.entrySet().stream()
            .map(e -> new NamedAmount(e.getKey(), money(e.getValue())))
            .sorted(Comparator.comparing(NamedAmount::amount).reversed())
            .toList();

        CustomerDues dues = customerDues();
        InventoryInsights inventory = inventory();

        List<RecentInvoice> recent = current.stream()
            .limit(RECENT_LIMIT)
            .map(invoice -> new RecentInvoice(invoice.getInvoiceNumber(), invoice.getCustomer().getName(),
                    money(invoice.getTotalAmount()), invoice.getCreatedAt()))
            .toList();

        BigDecimal averageOrderValue = total.orders == 0
            ? BigDecimal.ZERO
            : total.sales.divide(BigDecimal.valueOf(total.orders), 2, RoundingMode.HALF_UP);
        BigDecimal netOperating = total.grossProfit.subtract(expenseTotal);

        Kpis kpis = new Kpis(money(total.sales), total.orders, money(averageOrderValue), money(total.cogs),
                money(total.grossProfit), money(expenseTotal), money(netOperating), money(collected),
                dues.total(), total.uncostedLines);

        return new DashboardSummary(start, end, kpis, new Comparison(money(prior.sales), prior.orders),
                trend, monthlyTrend ? "MONTH" : "DAY", hours, topProducts, productProfit, inventory, collections, expenseBreakdown,
                dues.topCustomers(), recent);
    }

    private List<CustomerInvoice> invoicesBetween(LocalDate from, LocalDate to) {
        OffsetDateTime start = from.atStartOfDay(ZONE).toOffsetDateTime();
        OffsetDateTime end = to.plusDays(1).atStartOfDay(ZONE).toOffsetDateTime();
        return invoices.findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtDescIdDesc(start, end);
    }

    private CustomerDues customerDues() {
        Map<Long, BigDecimal> owing = new HashMap<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Object[] row : ledger.outstandingBalancesByCustomer()) {
            BigDecimal balance = (BigDecimal) row[1];
            if (balance.signum() > 0) {
                owing.put((Long) row[0], balance);
                total = total.add(balance);
            }
        }
        Map<Long, Customer> byId = customers.findAllById(owing.keySet()).stream()
            .collect(Collectors.toMap(Customer::getId, c -> c));
        List<DueRow> top = owing.entrySet().stream()
            .sorted(Map.Entry.<Long, BigDecimal>comparingByValue().reversed())
            .limit(TOP_N)
            .map(e -> {
                Customer customer = byId.get(e.getKey());
                return new DueRow(e.getKey(), customer == null ? "Unknown" : customer.getName(),
                        customer == null ? null : customer.getPhone(), money(e.getValue()));
            })
            .toList();
        return new CustomerDues(money(total), top);
    }

    private InventoryInsights inventory() {
        List<Product> active = products.findByActiveTrueOrderByNameAsc();
        long outOfStock = 0;
        long lowStock = 0;
        BigDecimal valuation = BigDecimal.ZERO;
        List<StockAlert> alerts = new ArrayList<>();
        for (Product product : active) {
            BigDecimal available = orZero(product.getAvailableStock());
            BigDecimal minimum = orZero(product.getMinimumStock());
            if (available.signum() > 0) {
                valuation = valuation.add(available.multiply(orZero(product.getPurchasePrice())));
            }
            String status = null;
            if (available.signum() <= 0) {
                status = "OUT_OF_STOCK";
                outOfStock++;
            } else if (available.compareTo(minimum) <= 0) {
                status = "LOW_STOCK";
                lowStock++;
            }
            if (status != null) {
                alerts.add(new StockAlert(product.getName(), product.getSku(), product.getUnit(),
                        qty(available), qty(minimum), status));
            }
        }
        List<StockAlert> topAlerts = alerts.stream()
            .sorted(Comparator.comparing(StockAlert::availableStock))
            .limit(ALERT_LIMIT)
            .toList();
        return new InventoryInsights(active.size(), outOfStock, lowStock, money(valuation), topAlerts);
    }

    private record CustomerDues(BigDecimal total, List<DueRow> topCustomers) {}

    /** Sums for a set of invoices. Profit is only counted on lines that have a cost snapshot. */
    private static final class Totals {
        BigDecimal sales = BigDecimal.ZERO;
        long orders;
        BigDecimal cogs = BigDecimal.ZERO;
        BigDecimal grossProfit = BigDecimal.ZERO;
        long uncostedLines;

        void addInvoice(CustomerInvoice invoice, Map<String, ProductAcc> byProduct) {
            sales = sales.add(invoice.getTotalAmount());
            orders++;
            for (InvoiceLine line : invoice.getLines()) {
                BigDecimal qty = line.getQuantity();
                BigDecimal lineTotal = line.getLineTotal();
                ProductAcc acc = byProduct == null ? null
                    : byProduct.computeIfAbsent(productKey(line),
                        k -> new ProductAcc(line.getProductName(), line.getUnitName()));
                if (acc != null) {
                    acc.quantity = acc.quantity.add(qty);
                    acc.revenue = acc.revenue.add(lineTotal);
                }
                BigDecimal unitCost = line.getUnitCost();
                if (unitCost == null) {
                    uncostedLines++;
                    if (acc != null) acc.uncostedLines++;
                    continue;
                }
                BigDecimal cost = unitCost.multiply(qty);
                BigDecimal profit = lineTotal.subtract(cost);
                cogs = cogs.add(cost);
                grossProfit = grossProfit.add(profit);
                if (acc != null) {
                    acc.cogs = acc.cogs.add(cost);
                    acc.grossProfit = acc.grossProfit.add(profit);
                }
            }
        }
    }

    private static final class ProductAcc {
        final String name;
        final String unit;
        BigDecimal quantity = BigDecimal.ZERO;
        BigDecimal revenue = BigDecimal.ZERO;
        BigDecimal cogs = BigDecimal.ZERO;
        BigDecimal grossProfit = BigDecimal.ZERO;
        long uncostedLines;

        ProductAcc(String name, String unit) {
            this.name = name;
            this.unit = unit;
        }

        ProductRow toRow() {
            return new ProductRow(name, unit, qty(quantity), money(revenue), money(cogs), money(grossProfit),
                    uncostedLines == 0);
        }
    }

    private static String productKey(InvoiceLine line) {
        String identity = line.getSku() != null && !line.getSku().isBlank()
            ? line.getSku().trim() : line.getProductName();
        String unit = line.getUnitName() == null ? "" : line.getUnitName();
        return (identity + "|" + unit).toLowerCase();
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static BigDecimal money(BigDecimal value) {
        return orZero(value).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal qty(BigDecimal value) {
        return orZero(value).setScale(3, RoundingMode.HALF_UP);
    }
}
