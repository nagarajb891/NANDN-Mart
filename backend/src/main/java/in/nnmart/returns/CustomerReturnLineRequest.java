package in.nnmart.returns;

import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CustomerReturnLineRequest(
        @NotNull Long originalInvoiceLineId,
        @NotNull @DecimalMin("0.001") @Digits(integer = 11, fraction = 3) BigDecimal quantity,
        @NotBlank @Pattern(regexp = "SALEABLE|DAMAGED|QUARANTINE") String condition) {}
