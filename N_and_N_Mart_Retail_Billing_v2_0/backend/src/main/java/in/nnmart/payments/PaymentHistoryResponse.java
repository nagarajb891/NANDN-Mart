package in.nnmart.payments;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import in.nnmart.customer.CustomerLedgerEntry;

public record PaymentHistoryResponse(
        Long id,
        Long customerId,
        String customerName,
        BigDecimal amount,
        String paymentMode,
        String channel,
        String reference,
        String remarks,
        String allocation,
        OffsetDateTime createdAt
) {
    /** CASH stays CASH; UPI, CARD and BANK are online; anything else is OTHER. */
    public static String channelOf(String paymentMode) {
        if (paymentMode == null) return "OTHER";
        return switch (paymentMode) {
            case "CASH" -> "CASH";
            case "UPI", "CARD", "BANK" -> "ONLINE";
            default -> "OTHER";
        };
    }

    public static PaymentHistoryResponse from(CustomerLedgerEntry entry) {
        return new PaymentHistoryResponse(entry.getId(), entry.getCustomer().getId(),
                entry.getCustomer().getName(), entry.getAmount(), entry.getPaymentMode(),
                channelOf(entry.getPaymentMode()), entry.getReference(), entry.getRemarks(),
                entry.getAllocation(), entry.getCreatedAt());
    }
}
