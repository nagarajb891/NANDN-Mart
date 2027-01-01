package in.nnmart.invoice;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;

/**
 * Temporary request contract for the PDF-generation endpoint.
 * In the completed billing workflow, this data will be built from the
 * saved invoice record, not trusted directly from a cashier's browser.
 */
public record InvoicePdfRequest(
    @NotBlank String invoiceNumber,
    @NotNull LocalDate invoiceDate,
    String customerName,
    String customerPhone,
    String customerGstin,
    String customerType,
    String businessName,
    String businessGstin,
    String businessAddress,
    @NotEmpty List<@Valid InvoiceLine> items,
    @NotNull @DecimalMin("0.00") BigDecimal subtotal,
    @NotNull @DecimalMin("0.00") BigDecimal discount,
    @NotNull @DecimalMin("0.00") BigDecimal cgst,
    @NotNull @DecimalMin("0.00") BigDecimal sgst,
    @NotNull @DecimalMin("0.00") BigDecimal igst,
    @NotNull @DecimalMin("0.00") BigDecimal grandTotal,
    String paymentMode,
    // Customer-level credit summary for the invoice PDF.
    BigDecimal previousOutstanding,
    BigDecimal amountPaidNow
) {
    public record InvoiceLine(
        @NotBlank String productName,
        String hsnCode,
        @NotNull @DecimalMin("0.00") BigDecimal quantity,
        @NotNull @DecimalMin("0.00") BigDecimal unitPrice,
        @NotNull @DecimalMin("0.00") BigDecimal gstRate,
        @NotNull @DecimalMin("0.00") BigDecimal lineTotal
    ) {}
}
