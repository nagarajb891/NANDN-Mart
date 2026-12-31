package in.nnmart.returns;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/customer-returns")
public class CustomerReturnController {
    private final CustomerReturnService service;
    public CustomerReturnController(CustomerReturnService service) { this.service = service; }

    @GetMapping
    public List<CustomerReturnResponse> list() { return service.listReturns(); }

    @GetMapping("/eligible-invoices")
    public List<EligibleReturnInvoiceResponse> eligibleInvoices() { return service.eligibleInvoices(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CustomerReturnResponse create(@Valid @RequestBody CustomerReturnRequest request) { return service.create(request); }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleStatus(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", ex.getReason() == null ? "Request failed" : ex.getReason()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream().findFirst()
                .map(FieldError::getDefaultMessage).orElse("Invalid customer return");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}
