package in.nnmart.returns;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CustomerReturnRequest(
        @NotNull Long invoiceId,
        @NotNull LocalDate returnDate,
        @NotBlank @Size(max = 300) String reason,
        @NotBlank @Pattern(regexp = "NONE|REFUND|CREDIT") String financialAdjustmentType,
        @Size(max = 100) String financialReference,
        @NotNull @DecimalMin("0.00") @Digits(integer = 12, fraction = 2) BigDecimal financialAmount,
        @NotBlank @Pattern(regexp = "[A-Fa-f0-9-]{36}") String requestKey,
        @NotEmpty @Size(max = 100) List<@Valid CustomerReturnLineRequest> lines) {}
