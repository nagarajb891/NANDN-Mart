
package in.nnmart.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final StockMovementRepository movements;
    private final InventoryStockService stock;

    public InventoryController(
            StockMovementRepository movements,
            InventoryStockService stock) {
        this.movements = movements;
        this.stock = stock;
    }

    @GetMapping("/movements")
    public List<StockMovement> movements(
            @RequestParam(name = "productId", required = false) Long productId,
            @RequestParam(name = "limit", defaultValue = "200") int limit) {
        PageRequest page = PageRequest.of(0, Math.clamp(limit, 1, 1000));
        return productId == null
                ? movements.findAllByOrderByCreatedAtDesc(page)
                : movements.findByProduct_IdOrderByCreatedAtDesc(productId, page);
    }

    @GetMapping("/products/{productId}/movements")
    public List<StockMovement> productMovements(
            @PathVariable("productId") Long productId) {
        return movements.findByProduct_IdOrderByCreatedAtDesc(productId);
    }

    @PostMapping("/adjustments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public StockMovement adjust(@Valid @RequestBody AdjustmentRequest r) {

        Product p = stock.lockProduct(r.productId());

        if (!p.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Product is inactive. Activate it before adjusting stock");
        }

        BigDecimal delta = "ADD".equals(r.direction()) ? r.quantity() : r.quantity().negate();
        return stock.changeSaleableStock(p, delta, "ADJUSTMENT_" + r.direction(), r.reason().trim(),
                r.performedBy() == null || r.performedBy().isBlank() ? "Unspecified" : r.performedBy().trim());
    }

    @PostMapping("/reconciliations")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public StockMovement reconcile(@Valid @RequestBody ReconciliationRequest request) {
        Product product = stock.lockProduct(request.productId());
        return stock.reconcile(product, request.physicalQuantity(), request.condition(), request.reason(),
                request.performedBy(), request.adjustmentDate());
    }

    public record AdjustmentRequest(
            @NotNull Long productId,
            @NotNull @DecimalMin("0.001") @Digits(integer = 11, fraction = 3) BigDecimal quantity,
            @NotBlank @Pattern(regexp = "ADD|REMOVE", message = "Direction must be ADD or REMOVE") String direction,
            @NotBlank @Size(max = 300) String reason,
            @Size(max = 80) String performedBy) {
    }

    public record ReconciliationRequest(
            @NotNull Long productId,
            @NotNull @DecimalMin("0.00") @Digits(integer = 11, fraction = 3) BigDecimal physicalQuantity,
            @NotBlank @Pattern(regexp = "SALEABLE|DAMAGED|QUARANTINE") String condition,
            @NotBlank @Size(max = 300) String reason,
            @NotNull LocalDate adjustmentDate,
            @NotBlank @Size(max = 80) String performedBy) {
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleStatus(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", ex.getReason() == null ? "Request failed" : ex.getReason()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(FieldError::getDefaultMessage)
                .orElse("Invalid adjustment data");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}
