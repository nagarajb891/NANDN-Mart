
package in.nnmart.purchase;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.List;
import in.nnmart.supplier.Supplier;
import in.nnmart.supplier.SupplierRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import in.nnmart.inventory.InventoryBatch;
import in.nnmart.inventory.InventoryBatchRepository;
import in.nnmart.inventory.StockMovement;
import in.nnmart.inventory.StockMovementRepository;
import in.nnmart.product.Product;
import in.nnmart.product.ProductRepository;

@Service
public class PurchaseReceivingService {

	private final PurchaseRepository purchases;
	private final PurchaseItemRepository purchaseItems;
	private final InventoryBatchRepository batches;
	private final StockMovementRepository movements;
	private final ProductRepository products;
	private final SupplierRepository suppliers;

	public PurchaseReceivingService(
			PurchaseRepository purchases,
			PurchaseItemRepository purchaseItems,
			InventoryBatchRepository batches,
			StockMovementRepository movements,
			ProductRepository products,
			SupplierRepository suppliers) {

		this.purchases = purchases;
		this.purchaseItems = purchaseItems;
		this.batches = batches;
		this.movements = movements;
		this.products = products;
		this.suppliers = suppliers;
	}

	@Transactional
	public void receivePurchase(Long purchaseId) {

		Purchase purchase = purchases.findById(purchaseId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Purchase not found"));

		if ("RECEIVED".equalsIgnoreCase(purchase.getStatus())) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT, "Purchase already received");
		}

		if (!"PENDING".equalsIgnoreCase(purchase.getStatus())) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT, "Only pending purchases can be received");
		}

		List<PurchaseItem> items =
				purchaseItems.findByPurchase_IdOrderByIdAsc(purchaseId);

		if (items.isEmpty()) {
			throw new ResponseStatusException(
					HttpStatus.BAD_REQUEST, "Purchase has no items");
		}

		for (PurchaseItem item : items) {

			Product product = products.findByIdForUpdate(item.getProduct().getId())
					.orElseThrow(() -> new ResponseStatusException(
							HttpStatus.NOT_FOUND, "Product not found"));

			BigDecimal enteredQuantity = item.getQuantity();
			BigDecimal baseQuantity = item.getBaseQuantity();

			if (enteredQuantity == null || enteredQuantity.signum() <= 0
					|| baseQuantity == null || baseQuantity.signum() <= 0) {
				throw new ResponseStatusException(
						HttpStatus.BAD_REQUEST, "Invalid purchase quantity");
			}

			// Convert purchase price into cost per base unit.
			BigDecimal costPerBaseUnit = item.getPurchasePrice()
					.multiply(enteredQuantity)
					.divide(baseQuantity, 6, RoundingMode.HALF_UP);

			BigDecimal previousStock = product.getAvailableStock();
			BigDecimal newStock = previousStock.add(baseQuantity);

			// Create a separate FIFO batch.
			InventoryBatch batch = new InventoryBatch();
			batch.setProduct(product);
			batch.setPurchase(purchase);
			batch.setQuantityReceived(baseQuantity);
			batch.setRemainingQuantity(baseQuantity);
			batch.setPurchasePrice(costPerBaseUnit);
			batches.save(batch);

			// Update product stock.
			product.setAvailableStock(newStock);
			product.setTotalStock(
					product.getTotalStock().add(baseQuantity));

			product.setPurchasePrice(costPerBaseUnit);

			products.save(product);

			// Record inventory movement.
			movements.save(new StockMovement(
					product,
					"PURCHASE_INWARD",
					baseQuantity,
					previousStock,
					newStock,
					"Purchase " + purchase.getPurchaseNumber()
					));
		}

		purchase.setStatus("RECEIVED");
		purchase.setReceivedAt(OffsetDateTime.now());

		purchases.save(purchase);
	}

	@Transactional
	public void submitPurchase(Long purchaseId) {

		Purchase purchase = purchases.findById(purchaseId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Purchase not found"));

		if (!"DRAFT".equalsIgnoreCase(purchase.getStatus())) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT,
					"Only draft purchases can be submitted");
		}

		List<PurchaseItem> items =
				purchaseItems.findByPurchase_IdOrderByIdAsc(purchaseId);

		if (items.isEmpty()) {
			throw new ResponseStatusException(
					HttpStatus.BAD_REQUEST,
					"Cannot submit an empty purchase");
		}

		purchase.setStatus("PENDING");
		purchases.save(purchase);
	}


	@Transactional
	public void deletePurchase(Long purchaseId) {

		Purchase purchase = purchases.findById(purchaseId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Purchase not found"));

		if ("RECEIVED".equalsIgnoreCase(purchase.getStatus())) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT,
					"Received purchases cannot be deleted because stock was already updated");
		}

		purchaseItems.deleteAll(purchaseItems.findByPurchase_IdOrderByIdAsc(purchaseId));
		purchases.delete(purchase);
	}

	@Transactional
	public void cancelPurchase(Long purchaseId, String reason) {

		Purchase purchase = purchases.findById(purchaseId)
				.orElseThrow(() -> new ResponseStatusException(
						HttpStatus.NOT_FOUND, "Purchase not found"));

		String status = purchase.getStatus();

		if (!"DRAFT".equalsIgnoreCase(status)
				&& !"PENDING".equalsIgnoreCase(status)) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT,
					"Only Draft or Pending purchases can be cancelled");
		}

		if (reason == null || reason.isBlank()) {
			throw new ResponseStatusException(
					HttpStatus.BAD_REQUEST,
					"Cancellation reason is required");
		}

		purchase.setStatus("CANCELLED");
		purchase.setCancellationReason(reason.trim());
		purchases.save(purchase);
	}
	
	public Supplier getSupplier(Long supplierId) {

	    return suppliers.findById(supplierId)
	        .filter(Supplier::isActive)
	        .orElseThrow(() -> new ResponseStatusException(
	            HttpStatus.NOT_FOUND, "Active supplier not found"));
	}


}
