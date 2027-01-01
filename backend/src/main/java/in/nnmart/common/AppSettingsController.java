package in.nnmart.common;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
public class AppSettingsController {
    private final AppSettingsService settings;

    public AppSettingsController(AppSettingsService settings) {
        this.settings = settings;
    }

    @GetMapping("/invoice-storage")
    public InvoiceStorageResponse invoiceStorage() {
        return new InvoiceStorageResponse(settings.invoiceStoragePath());
    }

    @PutMapping("/invoice-storage")
    public InvoiceStorageResponse updateInvoiceStorage(
            @Valid @RequestBody InvoiceStorageRequest request) {
        return new InvoiceStorageResponse(settings.updateInvoiceStoragePath(request.path()));
    }

    public record InvoiceStorageRequest(@NotBlank String path) {}
    public record InvoiceStorageResponse(String path) {}
}
