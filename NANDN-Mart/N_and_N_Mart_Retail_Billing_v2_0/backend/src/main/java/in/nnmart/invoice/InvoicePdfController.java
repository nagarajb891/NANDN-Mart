package in.nnmart.invoice;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/invoices")
public class InvoicePdfController {
    private final InvoicePdfService pdfService;

    public InvoicePdfController(InvoicePdfService pdfService) {
        this.pdfService = pdfService;
    }

    /**
     * Development endpoint to verify date-wise PDF storage.
     * The final POS will call the service after saving an invoice and payment
     * in the database transaction workflow.
     */
    @PostMapping("/pdf-preview")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> createPdfPreview(@Valid @RequestBody InvoicePdfRequest request) {
        try {
            Path path = pdfService.generate(request);
            return Map.of(
                "message", "PDF generated",
                "savedPath", path.toString()
            );
        } catch (java.nio.file.FileAlreadyExistsException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, ex.getMessage());
        } catch (IOException ex) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not save invoice PDF: " + ex.getMessage()
            );
        }
    }
}
