package in.nnmart.supplier;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SupplierRequest(
        @NotBlank(message = "Supplier name is required")
        @Size(max = 150, message = "Supplier name must be 150 characters or fewer")
        String name,

        @Size(max = 100, message = "Contact person must be 100 characters or fewer")
        String contactPerson,

        @NotBlank(message = "Phone number is required")
        @Size(max = 20, message = "Phone number must be 20 characters or fewer")
        @Pattern(regexp = "^[0-9+()\\-\\s]*$", message = "Phone number can contain only digits, spaces, + ( ) and -")
        String phone,

        @Email(message = "Email address is not valid")
        @Size(max = 150, message = "Email must be 150 characters or fewer")
        String email,

        @Pattern(regexp = "(?i)^([0-9A-Z]{15})?$", message = "GSTIN must be exactly 15 letters or digits")
        String gstin,

        @Size(max = 500, message = "Address must be 500 characters or fewer")
        String address
) {
}
