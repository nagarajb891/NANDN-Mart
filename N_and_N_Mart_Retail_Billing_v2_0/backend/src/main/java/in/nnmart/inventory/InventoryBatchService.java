
package in.nnmart.inventory;

import java.math.BigDecimal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;

@Service
public class InventoryBatchService {

    private final InventoryBatchRepository batches;
    private final ProductRepository products;
    private final StockMovementRepository movements;

    public InventoryBatchService(
            InventoryBatchRepository batches,
            ProductRepository products,
            StockMovementRepository movements) {
        this.batches = batches;
        this.products = products;
        this.movements = movements;
    }

    @Transactional
    public void recordOpeningStock(Product product, BigDecimal quantity) {

        InventoryBatch batch = new InventoryBatch();
        batch.setProduct(product);
        batch.setQuantityReceived(quantity);
        batch.setRemainingQuantity(quantity);
        batch.setPurchasePrice(product.getPurchasePrice());
        batches.save(batch);

        product.setTotalStock(quantity);
        product.setAvailableStock(quantity);
        products.save(product);

        movements.save(new StockMovement(
                product,
                "OPENING_STOCK",
                quantity,
                BigDecimal.ZERO,
                quantity,
                "Opening stock"));
    }

    @Transactional
    public int initializeOpeningBatches() {

        int created = 0;

        for (Product product : products.findAll()) {

            BigDecimal stock = product.getAvailableStock();

            if (stock == null || stock.signum() <= 0) {
                continue;
            }

            if (batches.existsByProduct_Id(product.getId())) {
                continue;
            }

            InventoryBatch batch = new InventoryBatch();

            batch.setProduct(product);
            batch.setQuantityReceived(stock);
            batch.setRemainingQuantity(stock);
            batch.setPurchasePrice(product.getPurchasePrice());

            batches.save(batch);

            movements.save(new StockMovement(
                    product,
                    "OPENING_STOCK",
                    stock,
                    BigDecimal.ZERO,
                    stock,
                    "Opening batch backfill for existing stock"));

            created++;
        }

        return created;
    }
}
