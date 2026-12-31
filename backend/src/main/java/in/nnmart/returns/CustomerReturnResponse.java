package in.nnmart.returns;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record CustomerReturnResponse(
        Long id, String returnNumber, Long invoiceId, String invoiceNumber, Long customerId,
        String customerName, String customerPhone, LocalDate returnDate, String reason,
        String financialAdjustmentType, String financialReference, BigDecimal financialAmount,
        OffsetDateTime createdAt, List<Line> lines) {
    public record Line(Long originalInvoiceLineId, Long productId, String productName,
            BigDecimal returnedQuantity, BigDecimal baseQuantity, String condition) {}

    public static CustomerReturnResponse from(CustomerReturn record) {
        return new CustomerReturnResponse(record.getId(), record.getReturnNumber(), record.getInvoice().getId(),
                record.getInvoiceNumber(), record.getCustomer().getId(), record.getCustomerName(), record.getCustomerPhone(),
                record.getReturnDate(), record.getReason(), record.getFinancialAdjustmentType(), record.getFinancialReference(),
                record.getFinancialAmount(), record.getCreatedAt(), record.getLines().stream()
                        .map(line -> new Line(line.getOriginalInvoiceLineId(), line.getProductId(), line.getProductName(),
                                line.getReturnedQuantity(), line.getBaseQuantity(), line.getCondition()))
                        .toList());
    }
}
