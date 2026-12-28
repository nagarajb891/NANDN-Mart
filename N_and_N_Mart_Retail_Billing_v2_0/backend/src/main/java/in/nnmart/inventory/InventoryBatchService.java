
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

    public InventoryBatchService(
            InventoryBatchRepository batches,
            ProductRepository products) {
        this.batches = batches;
        this.products = products;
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

            created++;
        }

        return created;
    }
}
