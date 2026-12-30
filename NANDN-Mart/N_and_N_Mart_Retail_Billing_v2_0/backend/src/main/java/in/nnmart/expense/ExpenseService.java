package in.nnmart.expense;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Month;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import jakarta.persistence.criteria.Predicate;

@Service
public class ExpenseService {

    // Expense days, "today" and the current month follow the shop's local time.
    static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Kolkata");

    private static final int MAX_PAGE_SIZE = 100;

    private static final Map<String, String> RECEIPT_TYPES = Map.of(
        "image/jpeg", ".jpg",
        "image/png", ".png",
        "application/pdf", ".pdf");

    public record Filter(
        String q,
        LocalDate from,
        LocalDate to,
        Long categoryId,
        Expense.PaymentMethod paymentMethod,
        Expense.PaymentStatus paymentStatus) {
    }

    private final ExpenseRepository expenses;
    private final ExpenseCategoryRepository categories;
    private final RecurringExpenseRepository recurring;
    private final ExpenseAuditLogRepository auditLogs;
    private final Path receiptDir;

    public ExpenseService(ExpenseRepository expenses,
                          ExpenseCategoryRepository categories,
                          RecurringExpenseRepository recurring,
                          ExpenseAuditLogRepository auditLogs,
                          @Value("${nnmart.expense.receipt-path}") String receiptPath) {
        this.expenses = expenses;
        this.categories = categories;
        this.recurring = recurring;
        this.auditLogs = auditLogs;
        this.receiptDir = Path.of(receiptPath);
    }

    @Transactional(readOnly = true)
    public Page<Expense> search(Filter filter, int page, int size) {
        Sort newestFirst = Sort.by(Sort.Direction.DESC, "expenseDate").and(Sort.by(Sort.Direction.DESC, "id"));
        PageRequest pageable = PageRequest.of(
            Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE), newestFirst);
        return expenses.findAll(matching(filter), pageable);
    }

    @Transactional(readOnly = true)
    public Expense find(Long id) {
        return findActive(id);
    }

    @Transactional
    public ExpenseResponse create(ExpenseRequest request, String username) {
        Instant now = Instant.now();
        Expense expense = new Expense();
        apply(expense, request);
        expense.setRecordedBy(username);
        expense.setRecordedAt(now);
        Expense saved = expenses.save(expense);
        audit(saved.getId(), "CREATED", username, now, null);
        return ExpenseResponse.from(saved);
    }

    @Transactional
    public ExpenseResponse update(Long id, ExpenseRequest request, String username) {
        Instant now = Instant.now();
        Expense expense = findActive(id);
        apply(expense, request);
        expense.markUpdated(username, now);
        Expense saved = expenses.save(expense);
        audit(id, "UPDATED", username, now, null);
        return ExpenseResponse.from(saved);
    }

    // Soft delete keeps the row so the audit trail and reports stay accurate.
    @Transactional
    public void delete(Long id, String username) {
        Instant now = Instant.now();
        Expense expense = findActive(id);
        expense.markDeleted(username, now);
        expenses.save(expense);
        audit(id, "DELETED", username, now, "Amount " + expense.getAmount());
    }

    @Transactional(readOnly = true)
    public List<ExpenseAuditLog> history(Long id) {
        return auditLogs.findByExpenseIdOrderByOccurredAtDesc(id);
    }

    @Transactional
    public ExpenseResponse attachReceipt(Long id, MultipartFile file, String username) {
        String contentType = file.getContentType();
        String extension = contentType == null ? null : RECEIPT_TYPES.get(contentType);
        if (file.isEmpty() || extension == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Receipt must be a JPG, PNG or PDF file");
        }

        Instant now = Instant.now();
        Expense expense = findActive(id);
        String storedName = UUID.randomUUID() + extension;
        try {
            Files.createDirectories(receiptDir);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, receiptDir.resolve(storedName), StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save the receipt");
        }

        String previous = expense.getReceiptFileName();
        expense.setReceiptFileName(storedName);
        expense.markUpdated(username, now);
        Expense saved = expenses.save(expense);
        audit(id, "RECEIPT_ADDED", username, now, file.getOriginalFilename());
        if (previous != null) {
            deleteReceiptFile(previous);
        }
        return ExpenseResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public Path receiptFile(Long id) {
        Expense expense = findActive(id);
        if (expense.getReceiptFileName() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No receipt is attached");
        }
        Path file = receiptDir.resolve(expense.getReceiptFileName());
        if (!Files.exists(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Receipt file is missing");
        }
        return file;
    }

    @Transactional
    public ExpenseResponse recordRecurringPayment(Long recurringId, RecurringPaymentRequest request, String username) {
        RecurringExpense item = recurring.findByIdAndActiveTrue(recurringId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recurring expense not found"));
        Instant now = Instant.now();

        Expense expense = new Expense();
        expense.setExpenseDate(request.paidOn());
        expense.setCategory(item.getCategory());
        expense.setRecurringExpense(item);
        expense.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
        expense.setPaymentMethod(request.paymentMethod());
        expense.setPaymentStatus(request.paymentStatus());
        expense.setDescription(item.getName());
        expense.setRecordedBy(username);
        expense.setRecordedAt(now);
        Expense saved = expenses.save(expense);

        if (request.paymentStatus() == Expense.PaymentStatus.PAID) {
            item.markPaid(request.paidOn());
            recurring.save(item);
        }
        audit(saved.getId(), "CREATED", username, now, "Recurring: " + item.getName());
        return ExpenseResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public ExpenseSummaryResponse summary() {
        LocalDate today = LocalDate.now(SHOP_ZONE);
        YearMonth month = YearMonth.from(today);
        List<Expense> monthly = expenses.findByDeletedFalseAndExpenseDateBetween(
            month.atDay(1), month.atEndOfMonth());
        List<Expense> todays = monthly.stream()
            .filter(e -> e.getExpenseDate().equals(today))
            .toList();

        List<ExpenseSummaryResponse.CategoryTotal> byCategory = monthly.stream()
            .collect(Collectors.groupingBy(e -> e.getCategory().getId()))
            .values().stream()
            .map(group -> new ExpenseSummaryResponse.CategoryTotal(
                group.get(0).getCategory().getId(), group.get(0).getCategory().getName(), sum(group)))
            .sorted(Comparator.comparing(ExpenseSummaryResponse.CategoryTotal::total, Comparator.reverseOrder()))
            .toList();

        List<ExpenseSummaryResponse.PaymentMethodTotal> byMethod = monthly.stream()
            .collect(Collectors.groupingBy(Expense::getPaymentMethod))
            .entrySet().stream()
            .map(entry -> new ExpenseSummaryResponse.PaymentMethodTotal(entry.getKey(), sum(entry.getValue())))
            .sorted(Comparator.comparing(ExpenseSummaryResponse.PaymentMethodTotal::total, Comparator.reverseOrder()))
            .toList();

        List<Expense> pending = expenses.findByDeletedFalseAndPaymentStatus(Expense.PaymentStatus.PENDING);
        return new ExpenseSummaryResponse(
            month.toString(),
            sum(monthly),
            sum(todays),
            sum(pending),
            monthly.size(),
            byCategory,
            byMethod);
    }

    @Transactional(readOnly = true)
    public List<ExpenseSummaryResponse.MonthTotal> yearlyTotals(int year) {
        List<Expense> rows = expenses.findByDeletedFalseAndExpenseDateBetween(
            LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31));
        return IntStream.rangeClosed(1, 12)
            .mapToObj(m -> {
                List<Expense> inMonth = rows.stream()
                    .filter(e -> e.getExpenseDate().getMonthValue() == m)
                    .toList();
                String name = Month.of(m).getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
                return new ExpenseSummaryResponse.MonthTotal(m, name, sum(inMonth), inMonth.size());
            })
            .toList();
    }

    private static Specification<Expense> matching(Filter filter) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("deleted"), false));
            if (filter.q() != null && !filter.q().isBlank()) {
                String like = "%" + filter.q().trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                    cb.like(cb.lower(root.get("description")), like),
                    cb.like(cb.lower(root.get("paidTo")), like)));
            }
            if (filter.from() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("expenseDate"), filter.from()));
            }
            if (filter.to() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("expenseDate"), filter.to()));
            }
            if (filter.categoryId() != null) {
                predicates.add(cb.equal(root.get("category").get("id"), filter.categoryId()));
            }
            if (filter.paymentMethod() != null) {
                predicates.add(cb.equal(root.get("paymentMethod"), filter.paymentMethod()));
            }
            if (filter.paymentStatus() != null) {
                predicates.add(cb.equal(root.get("paymentStatus"), filter.paymentStatus()));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private void apply(Expense expense, ExpenseRequest request) {
        expense.setExpenseDate(request.expenseDate());
        expense.setCategory(activeCategory(request.categoryId()));
        expense.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
        expense.setPaidTo(blankToNull(request.paidTo()));
        expense.setPaymentMethod(request.paymentMethod());
        expense.setPaymentStatus(request.paymentStatus());
        expense.setDescription(blankToNull(request.description()));
    }

    private ExpenseCategory activeCategory(Long id) {
        return categories.findById(id)
            .filter(ExpenseCategory::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active category"));
    }

    private Expense findActive(Long id) {
        return expenses.findByIdAndDeletedFalse(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found"));
    }

    private void audit(Long expenseId, String action, String username, Instant at, String details) {
        auditLogs.save(new ExpenseAuditLog(expenseId, action, username, at, details));
    }

    private void deleteReceiptFile(String storedName) {
        try {
            Files.deleteIfExists(receiptDir.resolve(storedName));
        } catch (IOException ignored) {
            // The database no longer points at the old file, so a leftover file is harmless.
        }
    }

    private static BigDecimal sum(List<Expense> rows) {
        return rows.stream()
            .map(Expense::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
