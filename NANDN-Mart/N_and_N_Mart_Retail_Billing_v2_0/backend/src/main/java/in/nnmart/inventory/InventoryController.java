
package in.nnmart.inventory;

import java.math.BigDecimal;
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

    private final ProductRepository products;
    private final StockMovementRepository movements;
    private final InventoryBatchRepository batches;

    public InventoryController(
            ProductRepository products,
            StockMovementRepository movements,
            InventoryBatchRepository batches) {
        this.products = products;
        this.movements = movements;
        this.batches = batches;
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

        Product p = products.findByIdForUpdate(r.productId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Product not found"));

        if (!p.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Product is inactive. Activate it before adjusting stock");
        }

        BigDecimal quantity = r.quantity();
        BigDecimal previous = p.getAvailableStock();
        BigDecimal next;

        if ("ADD".equals(r.direction())) {

            next = previous.add(quantity);

            // Create a new FIFO batch for manually added stock.
            InventoryBatch batch = new InventoryBatch();
            batch.setProduct(p);
            batch.setQuantityReceived(quantity);
            batch.setRemainingQuantity(quantity);
            batch.setPurchasePrice(p.getPurchasePrice());

            batches.save(batch);

        } else {

            next = previous.subtract(quantity);

            if (next.signum() < 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Adjustment would make stock negative");
            }

            // Deduct stock from the oldest FIFO batches first.
            List<InventoryBatch> availableBatches =
                    batches.findAvailableBatchesFIFO(p.getId());

            BigDecimal batchStock = availableBatches.stream()
                    .map(InventoryBatch::getRemainingQuantity)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            if (batchStock.compareTo(quantity) < 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Insufficient FIFO batch stock for this adjustment");
            }

            BigDecimal remainingToRemove = quantity;

            for (InventoryBatch batch : availableBatches) {

                if (remainingToRemove.signum() <= 0) {
                    break;
                }

                BigDecimal available = batch.getRemainingQuantity();

                BigDecimal deduction = available.min(remainingToRemove);

                batch.setRemainingQuantity(available.subtract(deduction));

                batches.save(batch);

                remainingToRemove = remainingToRemove.subtract(deduction);
            }
        }

        p.setAvailableStock(next);
        p.setTotalStock(p.getTotalStock().add(next.subtract(previous)));

        products.save(p);

        return movements.save(new StockMovement(
                p,
                "ADJUSTMENT_" + r.direction(),
                quantity,
                previous,
                next,
                r.reason().trim()));
    }

    public record AdjustmentRequest(
            @NotNull Long productId,
            @NotNull @DecimalMin("0.001") @Digits(integer = 11, fraction = 3) BigDecimal quantity,
            @NotBlank @Pattern(regexp = "ADD|REMOVE", message = "Direction must be ADD or REMOVE") String direction,
            @NotBlank @Size(max = 300) String reason) {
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
