package in.nnmart.product;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/products/{productId}/units")
public class ProductUnitController {
    private final ProductRepository products;
    private final ProductUnitRepository units;
    public ProductUnitController(ProductRepository products, ProductUnitRepository units){this.products=products;this.units=units;}
    @GetMapping public List<ProductUnit> list(@PathVariable("productId") Long productId){requireProduct(productId);return units.findByProductIdOrderByBaseQuantityAsc(productId);}
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public ProductUnit create(@PathVariable("productId") Long productId,@Valid @RequestBody ProductUnit input){
        Product p=requireProduct(productId);
        if(!List.of("PURCHASE","SALE","BOTH").contains(input.getUnitType())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unit type must be PURCHASE, SALE or BOTH");
        if(units.existsByProductIdAndUnitNameIgnoreCase(productId,input.getUnitName())) throw new ResponseStatusException(HttpStatus.CONFLICT,"This unit already exists for the product");
        input.setProduct(p); return units.save(input);
    }
    @DeleteMapping("/{unitId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("productId") Long productId,@PathVariable("unitId") Long unitId){
        requireProduct(productId); ProductUnit unit=units.findById(unitId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Unit not found"));
        if(!unit.getProduct().getId().equals(productId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unit not found");
        units.delete(unit);
    }
    private Product requireProduct(Long id){return products.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Product not found"));}
}
