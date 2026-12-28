
package in.nnmart.supplier;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

    private final SupplierRepository suppliers;

    public SupplierController(SupplierRepository suppliers) {
        this.suppliers = suppliers;
    }

    @GetMapping
    public List<Supplier> list() {
        return suppliers.findByActiveTrueOrderByNameAsc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Supplier create(@Valid @RequestBody Supplier supplier) {

        if (suppliers.existsByNameIgnoreCase(supplier.getName().trim())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Supplier already exists"
            );
        }

        supplier.setName(supplier.getName().trim());
        return suppliers.save(supplier);
    }

    @PutMapping("/{id}")
    public Supplier update(
            @PathVariable("id") Long id,
            @Valid @RequestBody Supplier input) {

        Supplier current = suppliers.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Supplier not found"
            ));

        current.setName(input.getName().trim());
        current.setContactPerson(input.getContactPerson());
        current.setPhone(input.getPhone());
        current.setEmail(input.getEmail());
        current.setGstin(input.getGstin());
        current.setAddress(input.getAddress());
        current.setActive(input.isActive());

        return suppliers.save(current);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {

        Supplier supplier = suppliers.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Supplier not found"
            ));

        supplier.setActive(false);
        suppliers.save(supplier);
    }
}
