package in.nnmart.common;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppSettingsService {
    private static final String INVOICE_PATH_KEY = "invoice.storage-path";
    private final AppSettingRepository settings;
    private final String defaultInvoiceStoragePath;

    public AppSettingsService(AppSettingRepository settings,
            @Value("${nnmart.invoice.storage-path:C:/NNMart/Invoices}") String defaultInvoiceStoragePath) {
        this.settings = settings;
        this.defaultInvoiceStoragePath = defaultInvoiceStoragePath;
    }

    @Transactional(readOnly = true)
    public String invoiceStoragePath() {
        return settings.findById(INVOICE_PATH_KEY)
            .map(AppSetting::getValue)
            .orElse(defaultInvoiceStoragePath);
    }

    @Transactional
    public String updateInvoiceStoragePath(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a folder path for saved invoices");
        }
        final Path path;
        try {
            path = Path.of(rawPath.trim()).normalize();
        } catch (InvalidPathException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The folder path is invalid");
        }
        if (!path.isAbsolute()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter an absolute folder path");
        }
        try {
            Files.createDirectories(path);
            if (!Files.isDirectory(path) || !Files.isWritable(path)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The folder is not writable");
            }
        } catch (IOException | SecurityException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Could not access the invoice folder: " + ex.getMessage());
        }
        String normalized = path.toString();
        AppSetting setting = settings.findById(INVOICE_PATH_KEY)
            .orElseGet(() -> new AppSetting(INVOICE_PATH_KEY, normalized));
        if (!setting.getValue().equals(normalized)) {
            settings.save(new AppSetting(INVOICE_PATH_KEY, normalized));
        } else {
            settings.save(setting);
        }
        return normalized;
    }
}
