package in.nnmart.returns;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record EligibleReturnInvoiceResponse(Long invoiceId, String invoiceNumber, Long customerId,
        String customerName, String customerPhone, OffsetDateTime invoiceDate, List<Line> lines) {
    public record Line(Long invoiceLineId, Long productId, String productName, String sku,
            String unitName, String baseUnit, BigDecimal soldQuantity, BigDecimal returnedQuantity,
            BigDecimal eligibleQuantity) {}
}
