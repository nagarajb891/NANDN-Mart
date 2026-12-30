
package in.nnmart.supplier;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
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
    public List<SupplierResponse> list() {
        return suppliers.findByActiveTrueOrderByNameAsc().stream()
            .map(SupplierResponse::from)
            .toList();
    }

    @GetMapping("/inactive")
    public List<SupplierResponse> listInactive() {
        return suppliers.findByActiveFalseOrderByNameAsc().stream()
            .map(SupplierResponse::from)
            .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierResponse create(@Valid @RequestBody SupplierRequest request) {
        ensurePhoneAvailable(clean(request.phone()), null);

        Supplier supplier = new Supplier();
        apply(supplier, request);
        return SupplierResponse.from(suppliers.save(supplier));
    }

    @PutMapping("/{id}")
    public SupplierResponse update(
            @PathVariable("id") Long id,
            @Valid @RequestBody SupplierRequest request) {

        Supplier current = find(id);
        ensurePhoneAvailable(clean(request.phone()), id);

        apply(current, request);
        return SupplierResponse.from(suppliers.save(current));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {
        Supplier supplier = find(id);
        supplier.setActive(false);
        suppliers.save(supplier);
    }

    @PutMapping("/{id}/activate")
    public SupplierResponse activate(@PathVariable("id") Long id) {
        Supplier supplier = find(id);
        supplier.setActive(true);
        return SupplierResponse.from(suppliers.save(supplier));
    }

    private Supplier find(Long id) {
        return suppliers.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Supplier not found"
            ));
    }

    private void ensurePhoneAvailable(String phone, Long currentId) {
        if (phone == null) {
            return;
        }

        Optional<Supplier> existing = suppliers.findFirstByPhone(phone);

        if (existing.isEmpty() || existing.get().getId().equals(currentId)) {
            return;
        }

        String message = existing.get().isActive()
            ? "A supplier with this phone number already exists"
            : "A supplier with this phone number already exists as an inactive supplier. Activate it from the inactive list instead.";

        throw new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static void apply(Supplier supplier, SupplierRequest request) {
        supplier.setName(request.name().trim());
        supplier.setContactPerson(clean(request.contactPerson()));
        supplier.setPhone(clean(request.phone()));
        supplier.setEmail(clean(request.email()));
        supplier.setGstin(upperOrNull(request.gstin()));
        supplier.setAddress(clean(request.address()));
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String upperOrNull(String value) {
        String cleaned = clean(value);
        return cleaned == null ? null : cleaned.toUpperCase();
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleStatus(ResponseStatusException ex) {
        String message = ex.getReason() != null ? ex.getReason() : ex.getStatusCode().toString();
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", message));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
            .findFirst()
            .map(FieldError::getDefaultMessage)
            .orElse("Invalid supplier details");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}
