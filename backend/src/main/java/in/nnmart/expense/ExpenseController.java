package in.nnmart.expense;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseService expenses;

    public ExpenseController(ExpenseService expenses) {
        this.expenses = expenses;
    }

    @GetMapping
    public ExpensePage list(@RequestParam(name = "q", required = false) String q,
                            @RequestParam(name = "from", required = false) LocalDate from,
                            @RequestParam(name = "to", required = false) LocalDate to,
                            @RequestParam(name = "categoryId", required = false) Long categoryId,
                            @RequestParam(name = "paymentMethod", required = false) Expense.PaymentMethod paymentMethod,
                            @RequestParam(name = "paymentStatus", required = false) Expense.PaymentStatus paymentStatus,
                            @RequestParam(name = "page", defaultValue = "0") int page,
                            @RequestParam(name = "size", defaultValue = "20") int size) {
        var filter = new ExpenseService.Filter(q, from, to, categoryId, paymentMethod, paymentStatus);
        var result = expenses.search(filter, page, size);
        return new ExpensePage(
            result.map(ExpenseResponse::from).getContent(),
            result.getNumber(),
            result.getSize(),
            result.getTotalElements(),
            result.getTotalPages());
    }

    @GetMapping("/summary")
    public ExpenseSummaryResponse summary() {
        return expenses.summary();
    }

    @GetMapping("/yearly")
    public List<ExpenseSummaryResponse.MonthTotal> yearly(@RequestParam(name = "year", required = false) Integer year) {
        int selected = year != null ? year : LocalDate.now(ExpenseService.SHOP_ZONE).getYear();
        if (selected < 2000 || selected > 2100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Year must be between 2000 and 2100");
        }
        return expenses.yearlyTotals(selected);
    }

    @GetMapping("/{id}")
    public ExpenseResponse get(@PathVariable("id") Long id) {
        return ExpenseResponse.from(expenses.find(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ExpenseResponse create(@Valid @RequestBody ExpenseRequest request, Authentication auth) {
        return expenses.create(request, auth.getName());
    }

    @PutMapping("/{id}")
    public ExpenseResponse update(@PathVariable("id") Long id,
                                  @Valid @RequestBody ExpenseRequest request,
                                  Authentication auth) {
        return expenses.update(id, request, auth.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id, Authentication auth) {
        expenses.delete(id, auth.getName());
    }

    @GetMapping("/{id}/history")
    public List<ExpenseAuditLog> history(@PathVariable("id") Long id) {
        return expenses.history(id);
    }

    @PostMapping(value = "/{id}/receipt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ExpenseResponse uploadReceipt(@PathVariable("id") Long id,
                                         @RequestParam("file") MultipartFile file,
                                         Authentication auth) {
        return expenses.attachReceipt(id, file, auth.getName());
    }

    @GetMapping("/{id}/receipt")
    public ResponseEntity<Resource> receipt(@PathVariable("id") Long id) {
        Path file = expenses.receiptFile(id);
        return ResponseEntity.ok()
            .contentType(mediaTypeFor(file))
            .body(new FileSystemResource(file));
    }

    private static MediaType mediaTypeFor(Path file) {
        String name = file.getFileName().toString();
        if (name.endsWith(".pdf")) {
            return MediaType.APPLICATION_PDF;
        }
        return name.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
    }

    public record ExpensePage(
        List<ExpenseResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages) {
    }
}
