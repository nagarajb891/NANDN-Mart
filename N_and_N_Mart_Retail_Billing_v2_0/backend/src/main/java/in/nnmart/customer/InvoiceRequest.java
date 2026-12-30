package in.nnmart.customer;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record InvoiceRequest(
        @NotNull(message = "Invoice amount is required")
        @DecimalMin(value = "0.01", message = "Invoice amount must be greater than zero")
        @Digits(integer = 12, fraction = 2, message = "Invoice amount allows up to 2 decimal places")
        BigDecimal amount,

        @Size(max = 300, message = "Notes must be 300 characters or fewer")
        String notes,

        @Size(max = 100, message = "An order can have at most 100 items")
        List<@Valid InvoiceLineRequest> items
) {}
