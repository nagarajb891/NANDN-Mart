package in.nnmart.invoice;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class InvoicePdfService {
    private static final DateTimeFormatter FOLDER_DATE =
        DateTimeFormatter.ISO_LOCAL_DATE;

    private final Path invoiceRoot;

    public InvoicePdfService(
        @Value("${nnmart.invoice.storage-path:C:/NNMart/Invoices}") String storagePath
    ) {
        this.invoiceRoot = Paths.get(storagePath).toAbsolutePath().normalize();
    }

    /**
     * Creates: <invoiceRoot>/<yyyy-MM-dd>/Invoice_<invoiceNumber>.pdf
     * CREATE_NEW prevents an existing PDF from being silently overwritten.
     */
    public Path generate(InvoicePdfRequest invoice) throws IOException {
        LocalDate date = invoice.invoiceDate();
        Path dayFolder = invoiceRoot.resolve(date.format(FOLDER_DATE)).normalize();

        if (!dayFolder.startsWith(invoiceRoot)) {
            throw new IOException("Invalid invoice date folder");
        }

        Files.createDirectories(dayFolder);

        String safeNumber = invoice.invoiceNumber().replaceAll("[^A-Za-z0-9._-]", "_");
        if (safeNumber.isBlank()) {
            throw new IOException("Invoice number is invalid");
        }

        Path target = dayFolder.resolve("Invoice_" + safeNumber + ".pdf");
        if (Files.exists(target)) {
            throw new FileAlreadyExistsException(
                "PDF already exists for invoice " + invoice.invoiceNumber()
            );
        }

        // Build in memory first, then create the final file without overwriting.
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);

            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                float y = 790;
                y = line(cs, 50, y, "N&N MART", 20, true);
                y = line(cs, 50, y - 4, safeText(invoice.businessAddress()), 9, false);
                y = line(cs, 50, y - 2, "GSTIN: " + safeText(invoice.businessGstin()), 9, false);
                y = line(cs, 50, y - 20, "TAX INVOICE", 15, true);
                y = line(cs, 50, y - 8, "Invoice No: " + safeText(invoice.invoiceNumber()), 10, false);
                y = line(cs, 50, y - 4, "Date: " + date, 10, false);
                y = line(cs, 50, y - 4, "Customer: " + safeText(invoice.customerName()), 10, false);
                y = line(cs, 50, y - 4, "Phone: " + safeText(invoice.customerPhone()), 10, false);
                y = line(cs, 50, y - 4, "Customer GSTIN: " + safeText(invoice.customerGstin()), 10, false);
                y -= 16;

                y = line(cs, 50, y, "Product / HSN", 9, true);
                y = line(cs, 310, y + 11, "Qty", 9, true);
                y = line(cs, 355, y + 11, "Rate", 9, true);
                y = line(cs, 430, y + 11, "GST%", 9, true);
                y = line(cs, 490, y + 11, "Amount", 9, true);
                y -= 5;

                for (InvoicePdfRequest.InvoiceLine item : invoice.items()) {
                    String label = safeText(item.productName()) +
                        (item.hsnCode() == null || item.hsnCode().isBlank()
                            ? "" : " / " + safeText(item.hsnCode()));
                    y = line(cs, 50, y, truncate(label, 42), 8, false);
                    line(cs, 310, y + 10, item.quantity().stripTrailingZeros().toPlainString(), 8, false);
                    line(cs, 355, y + 10, money(item.unitPrice()), 8, false);
                    line(cs, 430, y + 10, item.gstRate().stripTrailingZeros().toPlainString(), 8, false);
                    line(cs, 490, y + 10, money(item.lineTotal()), 8, false);
                    y -= 7;
                }

                y -= 16;
                y = line(cs, 380, y, "Subtotal: " + money(invoice.subtotal()), 9, false);
                y = line(cs, 380, y - 3, "Discount: " + money(invoice.discount()), 9, false);
                y = line(cs, 380, y - 3, "CGST: " + money(invoice.cgst()), 9, false);
                y = line(cs, 380, y - 3, "SGST: " + money(invoice.sgst()), 9, false);
                y = line(cs, 380, y - 3, "IGST: " + money(invoice.igst()), 9, false);
                y = line(cs, 380, y - 5, "CURRENT ORDER TOTAL: " + money(invoice.grandTotal()), 12, true);

                BigDecimal previousOutstanding = zeroIfNull(invoice.previousOutstanding());
                BigDecimal amountPaidNow = zeroIfNull(invoice.amountPaidNow());
                BigDecimal currentBillBalance = invoice.grandTotal().subtract(amountPaidNow)
                    .max(BigDecimal.ZERO);
                BigDecimal totalOutstanding = previousOutstanding.add(currentBillBalance);

                y -= 12;
                y = line(cs, 355, y, "PAYMENT SUMMARY", 10, true);
                y = line(cs, 355, y - 3, "Previous outstanding: " + money(previousOutstanding), 9, false);
                y = line(cs, 355, y - 2, "Amount paid now: " + money(amountPaidNow), 9, false);
                y = line(cs, 355, y - 2, "Current bill balance: " + money(currentBillBalance), 9, false);
                line(cs, 355, y - 4, "TOTAL OUTSTANDING AFTER THIS BILL: " + money(totalOutstanding), 11, true);
                line(cs, 50, 70, "Payment mode: " + safeText(invoice.paymentMode()), 9, false);
                line(cs, 50, 48, "Thank you for shopping with N&N Mart.", 9, false);
            }

            // Save to a temporary file in the same folder, then atomically move.
            Path temp = Files.createTempFile(dayFolder, ".invoice-", ".tmp");
            try {
                document.save(temp.toFile());
                try {
                    return Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException ex) {
                    return Files.move(temp, target);
                }
            } finally {
                Files.deleteIfExists(temp);
            }
        }
    }

    private static float line(PDPageContentStream cs, float x, float y,
                              String text, float size, boolean bold) throws IOException {
        cs.beginText();
        cs.setFont(bold ? PDType1Font.HELVETICA_BOLD : PDType1Font.HELVETICA, size);
        cs.newLineAtOffset(x, y);
        cs.showText(asciiSafe(text));
        cs.endText();
        return y - size - 5;
    }

    private static String asciiSafe(String value) {
        // Built-in PDF fonts are limited to WinAnsi; keep unsupported characters printable.
        return value == null ? "" : value.replace("₹", "Rs.").replaceAll("[^\\x20-\\x7E]", "?");
    }

    private static BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value.max(BigDecimal.ZERO);
    }

    private static String safeText(String value) {
        return value == null || value.isBlank() ? "-" : value;
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max - 3) + "...";
    }

    private static String money(BigDecimal value) {
        return "Rs. " + value.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString();
    }
}
