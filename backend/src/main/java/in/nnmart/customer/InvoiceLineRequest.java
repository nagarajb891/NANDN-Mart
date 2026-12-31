package in.nnmart.customer;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record InvoiceLineRequest(
        @NotBlank(message = "Product name is required")
        @Size(max = 150, message = "Product name must be 150 characters or fewer")
        String productName,

        @Size(max = 60, message = "SKU must be 60 characters or fewer")
        String sku,

        @Size(max = 40, message = "Unit must be 40 characters or fewer")
        String unitName,

        @NotNull(message = "Quantity is required")
        @DecimalMin(value = "0.001", message = "Quantity must be greater than zero")
        @Digits(integer = 11, fraction = 3, message = "Quantity allows up to 3 decimal places")
        BigDecimal quantity,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0.00", message = "Unit price cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "Unit price allows up to 2 decimal places")
        BigDecimal unitPrice,

        @NotNull(message = "Discount is required")
        @DecimalMin(value = "0.00", message = "Discount cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "Discount allows up to 2 decimal places")
        BigDecimal discount,

        @NotNull(message = "Line total is required")
        @DecimalMin(value = "0.00", message = "Line total cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "Line total allows up to 2 decimal places")
        BigDecimal lineTotal,

        @DecimalMin(value = "0.00", message = "GST rate cannot be negative")
        @Digits(integer = 3, fraction = 2, message = "GST rate allows up to 2 decimal places")
        BigDecimal gstRate,

        @DecimalMin(value = "0.00", message = "GST amount cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "GST amount allows up to 2 decimal places")
        BigDecimal gstAmount,

        Long productId,

        @DecimalMin(value = "0.001", message = "Base quantity must be greater than zero")
        @Digits(integer = 11, fraction = 3, message = "Base quantity allows up to 3 decimal places")
        BigDecimal baseQuantity
) {}
