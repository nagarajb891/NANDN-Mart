package in.nnmart.customer;

import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.product.ProductUnit;
import in.nnmart.product.ProductUnitRepository;

/** Links legacy invoice snapshots to products where their original SKU still matches. */
@Component
public class InvoiceLineProductBackfill implements ApplicationRunner {
    private final CustomerInvoiceRepository invoices;
    private final ProductRepository products;
    private final ProductUnitRepository units;

    public InvoiceLineProductBackfill(CustomerInvoiceRepository invoices, ProductRepository products, ProductUnitRepository units) {
        this.invoices = invoices;
        this.products = products;
        this.units = units;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (CustomerInvoice invoice : invoices.findAllByOrderByCreatedAtDesc()) {
            for (InvoiceLine line : invoice.getLines()) {
                if (line.getProduct() != null || line.getSku() == null || line.getSku().isBlank()) continue;
                Product product = products.findBySkuIgnoreCase(line.getSku().trim()).orElse(null);
                if (product == null) continue;
                BigDecimal multiplier = BigDecimal.ONE;
                String unitName = line.getUnitName();
                if (unitName != null && !unitName.equalsIgnoreCase(product.getUnit())) {
                    ProductUnit unit = units.findByProductIdOrderByBaseQuantityAsc(product.getId()).stream()
                            .filter(candidate -> candidate.getUnitName().equalsIgnoreCase(unitName)).findFirst().orElse(null);
                    if (unit != null) multiplier = unit.getBaseQuantity();
                }
                line.setProduct(product);
                if (line.getBaseQuantity() == null) {
                    line.setBaseQuantity(line.getQuantity().multiply(multiplier).setScale(3, RoundingMode.HALF_UP));
                }
            }
        }
    }
}
