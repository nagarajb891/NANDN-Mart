package in.nnmart.product;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductRepository products;

    public ProductController(ProductRepository products) {
        this.products = products;
    }

    @GetMapping
    public List<Product> list() {
        return products.findAll().stream()
            .filter(Product::isActive)
            .sorted((a, b) -> a.getName().compareToIgnoreCase(b.getName()))
            .toList();
    }
    
    @GetMapping("/inactive")
    public List<Product> listInactive() {
        return products.findAll().stream()
            .filter(p -> !p.isActive())
            .sorted((a, b) -> a.getName().compareToIgnoreCase(b.getName()))
            .toList();
    }

    @GetMapping("/{id}")
    public Product get(@PathVariable("id") Long id) {
        return products.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Product create(@Valid @RequestBody Product product) {
        if (products.existsBySkuIgnoreCase(product.getSku())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        return products.save(product);
    }

    @PutMapping("/{id}")
    public Product update(@PathVariable("id") Long id, @Valid @RequestBody Product input) {
        Product current = get(id);
        if (products.existsBySkuIgnoreCaseAndIdNot(input.getSku(), id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "SKU already exists");
        }
        current.setSku(input.getSku());
        current.setName(input.getName());
        current.setCategory(input.getCategory());
        current.setUnit(input.getUnit());
        current.setTotalStock(input.getTotalStock());
        current.setAvailableStock(input.getAvailableStock());
        current.setPurchasePrice(input.getPurchasePrice());
        current.setSellingPrice(input.getSellingPrice());
        current.setGstRate(input.getGstRate());
        current.setHsnCode(input.getHsnCode());
        current.setActive(input.isActive());
        return products.save(current);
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
}
