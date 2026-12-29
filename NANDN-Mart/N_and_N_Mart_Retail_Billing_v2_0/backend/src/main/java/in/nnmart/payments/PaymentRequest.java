package in.nnmart.payments;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PaymentRequest(
        @NotNull(message = "Payment amount is required")
        @DecimalMin(value = "0.01", message = "Payment amount must be greater than zero")
        @Digits(integer = 12, fraction = 2, message = "Payment amount allows up to 2 decimal places")
        BigDecimal amount,

        @Pattern(regexp = "^(CASH|UPI|CARD|BANK|OTHER)$", message = "Payment mode must be CASH, UPI, CARD, BANK or OTHER")
        String paymentMode,

        @Size(max = 100, message = "Reference must be 100 characters or fewer")
        String reference,

        @Size(max = 300, message = "Remarks must be 300 characters or fewer")
        String remarks
) {
}
