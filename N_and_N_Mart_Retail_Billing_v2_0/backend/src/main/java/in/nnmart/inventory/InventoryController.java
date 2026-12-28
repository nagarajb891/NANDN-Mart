
package in.nnmart.inventory;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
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
    public List<StockMovement> movements() {
        return movements.findTop200ByOrderByCreatedAtDesc();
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

        Product p = products.findById(r.productId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Product not found"));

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

        } else if ("REMOVE".equals(r.direction())) {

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

        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Direction must be ADD or REMOVE");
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
            @NotNull @DecimalMin("0.001") BigDecimal quantity,
            @NotBlank String direction,
            @NotBlank @Size(max = 300) String reason) {
    }
}
