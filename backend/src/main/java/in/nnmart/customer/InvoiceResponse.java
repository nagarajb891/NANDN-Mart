package in.nnmart.customer;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record InvoiceResponse(
        Long id,
        String invoiceNumber,
        BigDecimal totalAmount,
        BigDecimal paidAmount,
        BigDecimal dueAmount,
        BigDecimal taxAmount,
        String status,
        String notes,
        OffsetDateTime createdAt,
        List<LineItem> items
) {

    public record LineItem(
            int lineNo,
            String productName,
            String sku,
            String unitName,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal discount,
            BigDecimal lineTotal,
            BigDecimal gstRate,
            BigDecimal gstAmount,
            Long productId,
            BigDecimal baseQuantity
    ) {}

    public static InvoiceResponse from(CustomerInvoice invoice) {
        BigDecimal due = invoice.getDueAmount();
        String status;
        if (due.signum() <= 0) {
            status = "PAID";
        } else if (invoice.getPaidAmount().signum() == 0) {
            status = "UNPAID";
        } else {
            status = "PARTIAL";
        }
        List<LineItem> items = invoice.getLines().stream()
                .map(line -> new LineItem(line.getLineNo(), line.getProductName(), line.getSku(), line.getUnitName(),
                        line.getQuantity(), line.getUnitPrice(), line.getDiscount(), line.getLineTotal(),
                        line.getGstRate(), line.getGstAmount(), line.getProductId(), line.getBaseQuantity()))
                .toList();
        BigDecimal tax = items.stream().map(LineItem::gstAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new InvoiceResponse(invoice.getId(), invoice.getInvoiceNumber(), invoice.getTotalAmount(),
                invoice.getPaidAmount(), due, tax, status, invoice.getNotes(), invoice.getCreatedAt(), items);
    }
}
