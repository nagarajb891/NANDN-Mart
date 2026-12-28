
package in.nnmart.purchase;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import in.nnmart.inventory.InventoryBatchRepository;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;
import in.nnmart.product.ProductUnit;
import in.nnmart.product.ProductUnitRepository;

@Service
public class PurchaseItemService {

	private final PurchaseRepository purchases;
	private final PurchaseItemRepository items;
	private final ProductRepository products;
	private final InventoryBatchRepository batches;
	private final ProductUnitRepository productUnits;

	public PurchaseItemService(
			PurchaseRepository purchases,
			PurchaseItemRepository items,
			ProductRepository products,
			InventoryBatchRepository batches,
			ProductUnitRepository productUnits) {
		this.purchases = purchases;
		this.items = items;
		this.products = products;
		this.batches = batches;
		this.productUnits = productUnits;
	}

	@Transactional
	public PurchaseItem addItem(
	        Long purchaseId, Long productId, Long unitId,
	        BigDecimal quantity, BigDecimal purchasePrice,
	        BigDecimal gstRate) {

		Purchase purchase = purchases.findById(purchaseId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Purchase not found"));

		if (!"DRAFT".equals(purchase.getStatus())) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT, "Only draft purchases can be edited");
		}

		if (quantity == null || quantity.signum() <= 0 ||
		        purchasePrice == null || purchasePrice.signum() < 0 ||
		        gstRate == null || gstRate.signum() < 0 ||
		        gstRate.compareTo(new BigDecimal("100")) > 0) {
		    throw new ResponseStatusException(
		        HttpStatus.BAD_REQUEST, "Enter valid quantity, price and GST rate");
		}

		Product product = products.findById(productId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Product not found"));

		BigDecimal baseQuantity = quantity;
		String unitName = product.getUnit();
		ProductUnit selectedUnit = null;

		if (unitId != null) {
			selectedUnit = productUnits.findByProductIdOrderByBaseQuantityAsc(productId)
					.stream()
					.filter(u -> u.getId().equals(unitId))
					.findFirst()
					.orElseThrow(() -> new ResponseStatusException(
							HttpStatus.BAD_REQUEST, "Invalid product unit"));

			if (!"PURCHASE".equals(selectedUnit.getUnitType()) &&
					!"BOTH".equals(selectedUnit.getUnitType())) {
				throw new ResponseStatusException(
						HttpStatus.BAD_REQUEST, "This unit is not allowed for purchases");
			}

			baseQuantity = quantity.multiply(selectedUnit.getBaseQuantity());
			unitName = selectedUnit.getUnitName();
		}

		BigDecimal lineTotal = quantity.multiply(purchasePrice)
				.setScale(2, RoundingMode.HALF_UP);

		PurchaseItem item = new PurchaseItem();
		item.setPurchase(purchase);
		item.setProduct(product);
		item.setProductUnit(selectedUnit);
		item.setUnitName(unitName);
		item.setQuantity(quantity);
		item.setBaseQuantity(baseQuantity);
		item.setPurchasePrice(purchasePrice);
		item.setLineTotal(lineTotal);
		
		BigDecimal gstAmount = lineTotal.multiply(gstRate)
		    .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);

		item.setGstRate(gstRate);
		item.setGstAmount(gstAmount);

		PurchaseItem saved = items.save(item);

		recalculateTotals(purchase);

		return saved;
	}
	
	@Transactional
	public PurchaseItem updateItem(
	        Long purchaseId,
	        Long itemId,
	        Long productId,
	        Long unitId,
	        BigDecimal quantity,
	        BigDecimal purchasePrice, BigDecimal gstRate) {

	    Purchase purchase = purchases.findById(purchaseId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase not found"));

	    if (!"DRAFT".equals(purchase.getStatus())) {
	        throw new ResponseStatusException(
	            HttpStatus.CONFLICT, "Only draft purchases can be edited");
	    }

	    PurchaseItem item = items.findById(itemId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase item not found"));

	    if (!item.getPurchase().getId().equals(purchaseId)) {
	        throw new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase item not found");
	    }

	    if (quantity == null || quantity.signum() <= 0 ||
	            purchasePrice == null || purchasePrice.signum() < 0 ||
	            gstRate == null || gstRate.signum() < 0 ||
	            gstRate.compareTo(new BigDecimal("100")) > 0) {
	        throw new ResponseStatusException(
	            HttpStatus.BAD_REQUEST, "Enter valid quantity, price and GST rate");
	    }

	    Product product = products.findById(productId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Product not found"));

	    BigDecimal baseQuantity = quantity;
	    String unitName = product.getUnit();
	    ProductUnit selectedUnit = null;

	    if (unitId != null) {
	        selectedUnit = productUnits.findByProductIdOrderByBaseQuantityAsc(productId)
	            .stream()
	            .filter(u -> u.getId().equals(unitId))
	            .findFirst()
	            .orElseThrow(() -> new ResponseStatusException(
	                HttpStatus.BAD_REQUEST, "Invalid product unit"));

	        if (!"PURCHASE".equals(selectedUnit.getUnitType())
	                && !"BOTH".equals(selectedUnit.getUnitType())) {
	            throw new ResponseStatusException(
	                HttpStatus.BAD_REQUEST, "This unit cannot be used for purchases");
	        }

	        baseQuantity = quantity.multiply(selectedUnit.getBaseQuantity());
	        unitName = selectedUnit.getUnitName();
	    }

	    BigDecimal lineTotal = quantity.multiply(purchasePrice)
	        .setScale(2, RoundingMode.HALF_UP);

	    item.setProduct(product);
	    item.setProductUnit(selectedUnit);
	    item.setUnitName(unitName);
	    item.setQuantity(quantity);
	    item.setBaseQuantity(baseQuantity);
	    item.setPurchasePrice(purchasePrice);
	    item.setLineTotal(lineTotal);
	    BigDecimal gstAmount = lineTotal.multiply(gstRate)
	    	    .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);

	    	item.setGstRate(gstRate);
	    	item.setGstAmount(gstAmount);

	    PurchaseItem saved = items.save(item);
	    recalculateTotals(purchase);

	    return saved;
	}
	
	@Transactional
	public void removeItem(Long purchaseId, Long itemId) {
	    Purchase purchase = purchases.findById(purchaseId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase not found"));

	    if (!"DRAFT".equals(purchase.getStatus())) {
	        throw new ResponseStatusException(
	            HttpStatus.CONFLICT, "Only draft purchases can be edited");
	    }

	    PurchaseItem item = items.findById(itemId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase item not found"));

	    if (!item.getPurchase().getId().equals(purchaseId)) {
	        throw new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase item not found");
	    }

	    items.delete(item);
	    recalculateTotals(purchase);
	}

	private void recalculateTotals(Purchase purchase) {
	    java.util.List<PurchaseItem> purchaseItems =
	        items.findByPurchase_IdOrderByIdAsc(purchase.getId());

	    BigDecimal subtotal = purchaseItems.stream()
	        .map(PurchaseItem::getLineTotal)
	        .reduce(BigDecimal.ZERO, BigDecimal::add);

	    BigDecimal totalGst = purchaseItems.stream()
	        .map(PurchaseItem::getGstAmount)
	        .reduce(BigDecimal.ZERO, BigDecimal::add);

	    purchase.setSubtotal(subtotal);
	    purchase.setDiscount(BigDecimal.ZERO);
	    purchase.setGstAmount(totalGst);
	    purchase.setGrandTotal(subtotal.add(totalGst));

	    purchases.save(purchase);
	}
	
	
	@Transactional(readOnly = true)
	public java.util.List<PurchaseItem> getItems(Long purchaseId) {

	    purchases.findById(purchaseId)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Purchase not found"));

	    return items.findByPurchase_IdOrderByIdAsc(purchaseId);
	}
}
