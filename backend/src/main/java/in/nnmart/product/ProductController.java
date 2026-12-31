package in.nnmart.product;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import in.nnmart.inventory.InventoryBatchService;
import in.nnmart.category.CategoryService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductRepository products;
    private final InventoryBatchService inventoryBatches;
    private final CategoryService categories;

    public ProductController(ProductRepository products, InventoryBatchService inventoryBatches, CategoryService categories) {
        this.products = products;
        this.inventoryBatches = inventoryBatches;
        this.categories = categories;
    }

    @GetMapping
    public List<Product> list() {
        return products.findByActiveTrueOrderByNameAsc();
    }

    @GetMapping("/inactive")
    public List<Product> listInactive() {
        return products.findByActiveFalseOrderByNameAsc();
    }

    @GetMapping("/{id}")
    public Product get(@PathVariable("id") Long id) {
        return products.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Product create(@Valid @RequestBody Product product) {
        String sku = product.getSku().trim();
        if (products.existsBySkuIgnoreCase(sku)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        product.setCategory(categories.resolveActiveName(product.getCategory()));
        String barcode = clean(product.getBarcode());
        if (barcode != null && products.existsByBarcodeIgnoreCase(barcode)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Barcode already exists");
        }
        product.setBarcode(barcode);
        product.setDescription(clean(product.getDescription()));
        BigDecimal openingStock = product.getAvailableStock();
        product.setSku(sku);
        product.setTotalStock(BigDecimal.ZERO);
        product.setAvailableStock(BigDecimal.ZERO);
        Product saved = products.save(product);
        if (openingStock.signum() > 0) {
            inventoryBatches.recordOpeningStock(saved, openingStock);
        }
        return saved;
    }

    @PutMapping("/{id}")
    public Product update(@PathVariable("id") Long id, @Valid @RequestBody Product input) {
        Product current = get(id);
        String sku = input.getSku().trim();
        if (products.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        input.setCategory(categories.resolveActiveName(input.getCategory()));
        String barcode = clean(input.getBarcode());
        if (barcode != null && products.existsByBarcodeIgnoreCaseAndIdNot(barcode, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Barcode already exists");
        }
        current.setSku(sku);
        current.setName(input.getName());
        current.setCategory(input.getCategory());
        current.setDescription(clean(input.getDescription()));
        current.setBarcode(barcode);
        current.setUnit(input.getUnit());
        current.setMinimumStock(input.getMinimumStock());
        current.setPurchasePrice(input.getPurchasePrice());
        current.setSellingPrice(input.getSellingPrice());
        current.setGstRate(input.getGstRate());
        current.setHsnCode(input.getHsnCode());
        return products.save(current);
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {
        Product current = get(id);
        current.setActive(false);
        products.save(current);
    }
    
    @PutMapping("/{id}/activate")
    public Product activate(@PathVariable("id") Long id) {
        Product current = get(id);
        current.setActive(true);
        return products.save(current);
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
            .orElse("Invalid product data");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}
