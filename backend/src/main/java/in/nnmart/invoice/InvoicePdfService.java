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
import org.springframework.stereotype.Service;
import in.nnmart.common.AppSettingsService;

@Service
public class InvoicePdfService {
    private static final DateTimeFormatter FOLDER_YEAR = DateTimeFormatter.ofPattern("yyyy");
    private static final DateTimeFormatter FOLDER_MONTH = DateTimeFormatter.ofPattern("MM");
    private static final DateTimeFormatter FOLDER_DAY = DateTimeFormatter.ofPattern("dd");

    private final AppSettingsService settings;

    public InvoicePdfService(AppSettingsService settings) {
        this.settings = settings;
    }

    /**
     * Creates: <invoiceRoot>/<yyyy>/<MM>/<dd>/Invoice_<invoiceNumber>.pdf
     */
    public Path generate(InvoicePdfRequest invoice) throws IOException {
        return generate(invoice, "tax");
    }

    public Path generate(InvoicePdfRequest invoice, String documentType) throws IOException {
        Path invoiceRoot = Paths.get(settings.invoiceStoragePath()).toAbsolutePath().normalize();
        LocalDate date = invoice.invoiceDate();
        Path dayFolder = invoiceRoot.resolve(date.format(FOLDER_YEAR))
            .resolve(date.format(FOLDER_MONTH))
            .resolve(date.format(FOLDER_DAY)).normalize();

        if (!dayFolder.startsWith(invoiceRoot)) {
            throw new IOException("Invalid invoice date folder");
        }

        Files.createDirectories(dayFolder);

        String safeNumber = invoice.invoiceNumber().replaceAll("[^A-Za-z0-9._-]", "_");
        if (safeNumber.isBlank()) {
            throw new IOException("Invoice number is invalid");
        }

        Path target = dayFolder.resolve("Invoice_" + safeNumber + ".pdf");
        // Reprinting an edited invoice replaces its saved copy atomically.
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);

            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                boolean taxInvoice = !"bill".equalsIgnoreCase(documentType);
                float y = 790;

                text(cs, 50, y, "N&N MART", 20, true);
                textRight(cs, 545, y, taxInvoice ? "TAX INVOICE" : "BILL", 16, true);
                y -= 28;
                text(cs, 50, y, safeText(invoice.businessAddress()), 9, false);
                textRight(cs, 545, y, "Invoice No: " + safeText(invoice.invoiceNumber()), 10, true);
                y -= 15;
                text(cs, 50, y, "GSTIN: " + safeText(invoice.businessGstin()), 9, false);
                textRight(cs, 545, y, "Date: " + date, 9, false);
                y -= 18;
                rule(cs, 50, y, 495);
                y -= 22;

                text(cs, 50, y, "BILL TO", 9, true);
                text(cs, 50, y - 18, safeText(invoice.customerName()), 11, true);
                text(cs, 50, y - 34, "Phone: " + safeText(invoice.customerPhone()), 9, false);
                text(cs, 50, y - 49, "GSTIN: " + safeText(invoice.customerGstin()), 9, false);
                y -= 70;

                float tableTop = y;
                float productWidth = taxInvoice ? 235 : 285;
                float qtyX = 50 + productWidth;
                float rateX = qtyX + 55;
                float gstX = rateX + 75;
                float amountX = taxInvoice ? 485 : 460;

                cs.setNonStrokingColor(0.93f);
                cs.addRect(50, y - 22, 495, 22);
                cs.fill();
                cs.setNonStrokingColor(0f);
                text(cs, 58, y - 15, taxInvoice ? "Product / HSN" : "Product", 9, true);
                text(cs, qtyX + 5, y - 15, "Qty", 9, true);
                text(cs, rateX + 5, y - 15, "Rate", 9, true);
                if (taxInvoice) text(cs, gstX + 5, y - 15, "GST%", 9, true);
                textRight(cs, amountX + 57, y - 15, "Amount", 9, true);
                y -= 28;

                BigDecimal taxableValue = invoice.subtotal().subtract(invoice.discount());
                for (InvoicePdfRequest.InvoiceLine item : invoice.items()) {
                    String label = safeText(item.productName()) +
                        (!taxInvoice || item.hsnCode() == null || item.hsnCode().isBlank()
                            ? "" : " / " + safeText(item.hsnCode()));
                    text(cs, 58, y - 2, truncate(label, taxInvoice ? 34 : 43), 9, false);
                    text(cs, qtyX + 5, y - 2, item.quantity().stripTrailingZeros().toPlainString(), 9, false);
                    text(cs, rateX + 5, y - 2, money(item.unitPrice()), 9, false);
                    if (taxInvoice) text(cs, gstX + 5, y - 2, item.gstRate().stripTrailingZeros().toPlainString(), 9, false);
                    textRight(cs, amountX + 57, y - 2, money(item.lineTotal()), 9, false);
                    y -= 22;
                    rule(cs, 50, y + 5, 495);
                }

                y -= 18;
                float summaryLabelX = 330;
                text(cs, summaryLabelX, y, "Discount", 9, false);
                textRight(cs, 545, y, money(invoice.discount()), 9, false);
                y -= 18;
                if (taxInvoice) {
                    text(cs, summaryLabelX, y, "Taxable value", 9, false);
                    textRight(cs, 545, y, money(taxableValue), 9, false);
                    y -= 18;
                    text(cs, summaryLabelX, y, "CGST", 9, false);
                    textRight(cs, 545, y, money(invoice.cgst()), 9, false);
                    y -= 18;
                    text(cs, summaryLabelX, y, "SGST", 9, false);
                    textRight(cs, 545, y, money(invoice.sgst()), 9, false);
                    y -= 18;
                }

                BigDecimal amountPaidNow = zeroIfNull(invoice.amountPaidNow());
                BigDecimal currentBillBalance = invoice.grandTotal().subtract(amountPaidNow)
                    .max(BigDecimal.ZERO);

                cs.setNonStrokingColor(0.93f);
                cs.addRect(320, y - 30, 225, 38);
                cs.fill();
                cs.setNonStrokingColor(0f);
                text(cs, 330, y - 15, "CURRENT ORDER TOTAL", 11, true);
                textRight(cs, 535, y - 15, money(invoice.grandTotal()), 11, true);
                y -= 52;

                text(cs, 50, y, "PAYMENT DETAILS", 10, true);
                text(cs, 50, y - 18, "Amount paid for this order", 9, false);
                textRight(cs, 545, y - 18, money(amountPaidNow), 9, false);
                text(cs, 50, y - 36, "Balance payable for this order", 9, false);
                textRight(cs, 545, y - 36, money(currentBillBalance), 9, true);
                text(cs, 50, y - 54, "Payment method", 9, false);
                textRight(cs, 545, y - 54, safeText(invoice.paymentMode()), 9, true);

                if ("HOTEL".equalsIgnoreCase(invoice.customerType())
                        && invoice.previousOutstanding() != null) {
                    text(cs, 50, y - 72, "Total customer balance remaining", 9, false);
                    textRight(cs, 545, y - 72, money(invoice.previousOutstanding()), 9, true);
                }

                rule(cs, 50, 70, 495);
                text(cs, 50, 52, "Thank you for shopping with N&N Mart.", 9, false);
            }

            // Save to a temporary file in the same folder, then atomically move.
            Path temp = Files.createTempFile(dayFolder, ".invoice-", ".tmp");
            try {
                document.save(temp.toFile());
                try {
                    return Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE,
                        StandardCopyOption.REPLACE_EXISTING);
                } catch (AtomicMoveNotSupportedException | FileAlreadyExistsException ex) {
                    return Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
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

    private static void text(PDPageContentStream cs, float x, float y,
                             String value, float size, boolean bold) throws IOException {
        cs.beginText();
        cs.setFont(bold ? PDType1Font.HELVETICA_BOLD : PDType1Font.HELVETICA, size);
        cs.newLineAtOffset(x, y);
        cs.showText(asciiSafe(value));
        cs.endText();
    }

    private static void textRight(PDPageContentStream cs, float right, float y,
                                  String value, float size, boolean bold) throws IOException {
        String safe = asciiSafe(value);
        float width = (bold ? PDType1Font.HELVETICA_BOLD : PDType1Font.HELVETICA)
            .getStringWidth(safe) / 1000 * size;
        text(cs, right - width, y, safe, size, bold);
    }

    private static void rule(PDPageContentStream cs, float x, float y, float width) throws IOException {
        cs.setStrokingColor(0.75f);
        cs.setLineWidth(0.5f);
        cs.moveTo(x, y);
        cs.lineTo(x + width, y);
        cs.stroke();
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
