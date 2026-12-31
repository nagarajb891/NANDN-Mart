package in.nnmart.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.purchase.Purchase;

/** Central stock mutation path shared by POS, returns, receiving and reconciliation. */
@Service
public class InventoryStockService {
    private final ProductRepository products;
    private final InventoryBatchRepository batches;
    private final StockMovementRepository movements;
    private final EntityManager entityManager;

    public InventoryStockService(ProductRepository products, InventoryBatchRepository batches, StockMovementRepository movements, EntityManager entityManager) {
        this.products = products;
        this.batches = batches;
        this.movements = movements;
        this.entityManager = entityManager;
    }

    @Transactional
    public Product lockProduct(Long productId) {
        Product product = products.findByIdForUpdate(productId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
        entityManager.refresh(product, LockModeType.PESSIMISTIC_WRITE);
        return product;
    }

    @Transactional
    public void deductSale(Long productId, BigDecimal quantity, String reason) {
        Product product = lockProduct(productId);
        if (!product.isActive()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Product is inactive");
        changeSaleableStock(product, quantity.negate(), "POS_SALE", reason, "POS");
    }

    @Transactional
    public void restoreSale(Long productId, BigDecimal quantity, String reason) {
        Product product = lockProduct(productId);
        changeSaleableStock(product, quantity, "POS_SALE_RESTOCK", reason, "POS");
    }

    @Transactional
    public StockMovement changeSaleableStock(Product product, BigDecimal delta, String movementType, String reason, String performedBy) {
        BigDecimal previous = product.getAvailableStock();
        BigDecimal next = previous.add(delta);
        if (next.signum() < 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Adjustment would make stock negative");
        BigDecimal physicalPrevious = product.getTotalStock();
        if (physicalPrevious.add(delta).compareTo(product.getDamagedStock().add(product.getQuarantineStock())) < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Adjustment would reduce physical stock below damaged and quarantine quantities");
        }
        if (delta.signum() > 0) addBatch(product, delta, product.getPurchasePrice(), null);
        else if (delta.signum() < 0) consumeBatches(product, delta.abs());
        product.setAvailableStock(next);
        product.setTotalStock(physicalPrevious.add(delta));
        products.save(product);
        StockMovement movement = new StockMovement(product, movementType, delta.abs(), previous, next, reason);
        movement.setAdjustmentDetails(physicalPrevious, product.getTotalStock(), null, delta, performedBy, "SALEABLE", null);
        return movements.save(movement);
    }

    @Transactional
    public StockMovement receivePurchase(Product product, Purchase purchase, BigDecimal quantity, BigDecimal unitCost, String reason) {
        BigDecimal previous = product.getAvailableStock();
        BigDecimal physicalPrevious = product.getTotalStock();
        addBatch(product, quantity, unitCost, purchase);
        product.setAvailableStock(previous.add(quantity));
        product.setTotalStock(physicalPrevious.add(quantity));
        product.setPurchasePrice(unitCost);
        products.save(product);
        StockMovement movement = new StockMovement(product, "PURCHASE_INWARD", quantity, previous, product.getAvailableStock(), reason);
        movement.setAdjustmentDetails(physicalPrevious, product.getTotalStock(), null, quantity, null, "SALEABLE", null);
        return movements.save(movement);
    }

    @Transactional
    public StockMovement receiveCustomerReturn(Product product, BigDecimal quantity, String condition, String reason) {
        BigDecimal previousAvailable = product.getAvailableStock();
        BigDecimal previousPhysical = product.getTotalStock();
        if ("SALEABLE".equals(condition)) {
            addBatch(product, quantity, product.getPurchasePrice(), null);
            product.setAvailableStock(previousAvailable.add(quantity));
        } else if ("DAMAGED".equals(condition)) {
            product.setDamagedStock(product.getDamagedStock().add(quantity));
        } else if ("QUARANTINE".equals(condition)) {
            product.setQuarantineStock(product.getQuarantineStock().add(quantity));
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown returned product condition");
        }
        product.setTotalStock(previousPhysical.add(quantity));
        products.save(product);
        StockMovement movement = new StockMovement(product, "CUSTOMER_RETURN_" + condition, quantity, previousAvailable, product.getAvailableStock(), reason);
        movement.setAdjustmentDetails(previousPhysical, product.getTotalStock(), null, quantity, null, condition, null);
        return movements.save(movement);
    }

    @Transactional
    public StockMovement reconcile(Product product, BigDecimal physicalQuantity, String condition, String reason, String performedBy, LocalDate date) {
        BigDecimal previousPhysical = product.getTotalStock();
        BigDecimal delta = physicalQuantity.subtract(previousPhysical);
        BigDecimal previousAvailable = product.getAvailableStock();
        BigDecimal nextAvailable = previousAvailable;

        if ("SALEABLE".equals(condition)) {
            nextAvailable = previousAvailable.add(delta);
            if (nextAvailable.signum() < 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Physical quantity is below recorded damaged and quarantine stock");
            }
            if (delta.signum() > 0) addBatch(product, delta, product.getPurchasePrice(), null);
            if (delta.signum() < 0) consumeBatches(product, delta.abs());
            product.setAvailableStock(nextAvailable);
        } else if ("DAMAGED".equals(condition)) {
            BigDecimal next = product.getDamagedStock().add(delta);
            if (next.signum() < 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Decrease exceeds recorded damaged stock");
            product.setDamagedStock(next);
        } else if ("QUARANTINE".equals(condition)) {
            BigDecimal next = product.getQuarantineStock().add(delta);
            if (next.signum() < 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Decrease exceeds recorded quarantine stock");
            product.setQuarantineStock(next);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Saleable, Damaged, or Quarantine stock");
        }

        product.setTotalStock(physicalQuantity);
        products.save(product);
        StockMovement movement = new StockMovement(product, "PHYSICAL_RECONCILIATION", delta.abs(), previousAvailable, nextAvailable, reason.trim());
        movement.setAdjustmentDetails(previousPhysical, physicalQuantity, physicalQuantity, delta, performedBy.trim(), condition, date == null ? null : date.atStartOfDay(ZoneId.systemDefault()).toOffsetDateTime());
        return movements.save(movement);
    }

    private void addBatch(Product product, BigDecimal quantity, BigDecimal cost, Purchase purchase) {
        InventoryBatch batch = new InventoryBatch();
        batch.setProduct(product);
        batch.setPurchase(purchase);
        batch.setQuantityReceived(quantity);
        batch.setRemainingQuantity(quantity);
        batch.setPurchasePrice(cost == null ? BigDecimal.ZERO : cost);
        batches.save(batch);
    }

    private void consumeBatches(Product product, BigDecimal quantity) {
        List<InventoryBatch> available = new ArrayList<>(batches.findAvailableBatchesFIFO(product.getId()));
        BigDecimal batchQuantity = available.stream().map(InventoryBatch::getRemainingQuantity).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal systemSaleable = product.getAvailableStock();
        if (batchQuantity.compareTo(systemSaleable) < 0) {
            BigDecimal missing = systemSaleable.subtract(batchQuantity);
            addBatch(product, missing, product.getPurchasePrice(), null);
            movements.save(new StockMovement(product, "BATCH_BACKFILL", missing, systemSaleable, systemSaleable,
                    "FIFO cost layer backfill; saleable balance unchanged"));
            available = new ArrayList<>(batches.findAvailableBatchesFIFO(product.getId()));
        } else if (batchQuantity.compareTo(systemSaleable) > 0) {
            BigDecimal excess = batchQuantity.subtract(systemSaleable);
            Collections.reverse(available);
            for (InventoryBatch batch : available) {
                if (excess.signum() <= 0) break;
                BigDecimal take = batch.getRemainingQuantity().min(excess);
                batch.setRemainingQuantity(batch.getRemainingQuantity().subtract(take));
                batches.save(batch);
                excess = excess.subtract(take);
            }
            movements.save(new StockMovement(product, "BATCH_RECONCILIATION", batchQuantity.subtract(systemSaleable), systemSaleable, systemSaleable,
                    "FIFO cost layers reconciled to saleable balance"));
            available = new ArrayList<>(batches.findAvailableBatchesFIFO(product.getId()));
        }
        BigDecimal remaining = quantity;
        for (InventoryBatch batch : available) {
            if (remaining.signum() <= 0) break;
            BigDecimal take = batch.getRemainingQuantity().min(remaining);
            batch.setRemainingQuantity(batch.getRemainingQuantity().subtract(take));
            batches.save(batch);
            remaining = remaining.subtract(take);
        }
        if (remaining.signum() > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "FIFO stock is insufficient; reconcile inventory before completing this sale");
    }
}
