package in.nnmart.customer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import in.nnmart.inventory.InventoryStockService;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.product.ProductUnit;
import in.nnmart.product.ProductUnitRepository;
import in.nnmart.returns.CustomerReturnRepository;

@ExtendWith(MockitoExtension.class)
class CustomerInvoiceCostTest {
    @Mock CustomerRepository customers;
    @Mock CustomerLedgerRepository ledger;
    @Mock CustomerInvoiceRepository invoices;
    @Mock ProductRepository products;
    @Mock ProductUnitRepository productUnits;
    @Mock InventoryStockService inventoryStock;
    @Mock CustomerReturnRepository returns;
    @Mock Customer customer;
    @Mock Product product;
    @InjectMocks CustomerController controller;

    @Test
    void recordsBaseUnitCostWithoutChangingStockDeduction() {
        prepareInvoice();

        CustomerInvoice invoice = createInvoice("pcs");

        assertEquals(new BigDecimal("4.50"), invoice.getLines().getFirst().getUnitCost());
        verify(inventoryStock).deductSale(11L, new BigDecimal("1.000"), "POS invoice INV01");
    }

    @Test
    void recordsConfiguredPackCostAndDeductsBaseQuantity() {
        prepareInvoice();
        ProductUnit pack = new ProductUnit();
        pack.setUnitName("pack");
        pack.setUnitType("SALE");
        pack.setBaseQuantity(new BigDecimal("6"));
        pack.setPurchasePrice(new BigDecimal("25.00"));
        when(productUnits.findByProductIdOrderByBaseQuantityAsc(11L)).thenReturn(List.of(pack));

        CustomerInvoice invoice = createInvoice("pack");

        assertEquals(new BigDecimal("25.00"), invoice.getLines().getFirst().getUnitCost());
        verify(inventoryStock).deductSale(11L, new BigDecimal("6.000"), "POS invoice INV01");
    }

    @Test
    void derivesPackCostFromBaseCostWhenNoPackCostIsSet() {
        prepareInvoice();
        ProductUnit pack = new ProductUnit();
        pack.setUnitName("pack");
        pack.setUnitType("SALE");
        pack.setBaseQuantity(new BigDecimal("6"));
        when(productUnits.findByProductIdOrderByBaseQuantityAsc(11L)).thenReturn(List.of(pack));
        when(product.getPurchasePrice()).thenReturn(new BigDecimal("4.50"));

        CustomerInvoice invoice = createInvoice("pack");

        assertEquals(new BigDecimal("27.00"), invoice.getLines().getFirst().getUnitCost());
    }

    private void prepareInvoice() {
        when(customers.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(customer.isActive()).thenReturn(true);
        when(products.findById(11L)).thenReturn(Optional.of(product));
        when(product.getSku()).thenReturn("MILK");
        when(product.getUnit()).thenReturn("pcs");
        when(product.getId()).thenReturn(11L);
        when(invoices.save(any(CustomerInvoice.class))).thenAnswer(call -> call.getArgument(0));
    }

    private CustomerInvoice createInvoice(String unit) {
        if ("pcs".equals(unit)) {
            when(product.getPurchasePrice()).thenReturn(new BigDecimal("4.50"));
        }
        InvoiceLineRequest line = new InvoiceLineRequest("Milk", "MILK", unit, BigDecimal.ONE,
            BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO, 11L, null);
        controller.createInvoice(1L, new InvoiceRequest(BigDecimal.TEN, null, List.of(line)));
        ArgumentCaptor<CustomerInvoice> saved = ArgumentCaptor.forClass(CustomerInvoice.class);
        verify(invoices).save(saved.capture());
        return saved.getValue();
    }
}
