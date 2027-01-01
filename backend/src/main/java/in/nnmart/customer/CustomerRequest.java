package in.nnmart.customer;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CustomerRequest(
        @NotBlank(message = "Customer name is required")
        @Size(max = 150, message = "Customer name must be 150 characters or fewer")
        String name,

        @NotBlank(message = "Phone number is required")
        @Size(max = 20, message = "Phone number must be 20 characters or fewer")
        @Pattern(regexp = "^[0-9+()\\-\\s]+$", message = "Phone number can contain only digits, spaces, + ( ) and -")
        String phone,

        @Email(message = "Email address is not valid")
        @Size(max = 150, message = "Email must be 150 characters or fewer")
        String email,

        @Pattern(regexp = "(?i)^([0-9A-Z]{15})?$", message = "GSTIN must be exactly 15 letters or digits")
        String gstin,

        @Pattern(regexp = "^(RETAIL|HOTEL|WHOLESALE|B2B)$", message = "Customer type must be RETAIL, HOTEL, WHOLESALE or B2B")
        String customerType,

        @Size(max = 500, message = "Address must be 500 characters or fewer")
        String address,

        @Size(max = 100, message = "City must be 100 characters or fewer")
        String city,

        @Size(max = 100, message = "State must be 100 characters or fewer")
        String state,

        @Pattern(regexp = "^([0-9]{6})?$", message = "Pincode must be 6 digits")
        String pincode,

        @DecimalMin(value = "0", message = "Credit limit cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "Credit limit allows up to 2 decimal places")
        BigDecimal creditLimit,

        // Only used when creating a customer; ignored on update.
        @DecimalMin(value = "0", message = "Opening balance cannot be negative")
        @Digits(integer = 12, fraction = 2, message = "Opening balance allows up to 2 decimal places")
        BigDecimal openingBalance
) {
}
