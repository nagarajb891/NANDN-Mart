
package in.nnmart.purchase;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/purchases")
public class PurchaseController {

	private final PurchaseRepository purchases;
	private final PurchaseReceivingService receivingService;
	private final PurchaseItemService purchaseItemService;

	public PurchaseController(
			PurchaseRepository purchases,
			PurchaseReceivingService receivingService,
			PurchaseItemService purchaseItemService) {
		this.purchases = purchases;
		this.receivingService = receivingService;
		this.purchaseItemService = purchaseItemService;
	}

	@GetMapping
	public List<Purchase> list() {
		return purchases.findAllByOrderByCreatedAtDesc();
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable("id") Long id) {
		receivingService.deletePurchase(id);
	}

	@PostMapping("/{id}/receive")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void receive(@PathVariable("id") Long id) {
		receivingService.receivePurchase(id);
	}

	@PostMapping("/{id}/submit")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void submit(@PathVariable("id") Long id) {
		receivingService.submitPurchase(id);
	}

	@PostMapping("/{id}/cancel")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void cancel(
			@PathVariable("id") Long id,
			@RequestBody CancelPurchaseRequest request) {

		receivingService.cancelPurchase(id, request.reason());
	}

	public record CancelPurchaseRequest(String reason) {
	}


	@PostMapping("/draft")
	@ResponseStatus(HttpStatus.CREATED)
	public Purchase createDraft(@RequestBody PurchaseDraftRequest request) {

		Purchase purchase = new Purchase();

		purchase.setPurchaseNumber(
				"PUR-" + System.currentTimeMillis());

		purchase.setSupplier(
				receivingService.getSupplier(request.supplierId()));

		purchase.setPurchaseDate(
				request.purchaseDate());

		purchase.setStatus("DRAFT");

		return purchases.save(purchase);
	}

	public record PurchaseDraftRequest(
			Long supplierId,
			java.time.LocalDate purchaseDate
			) {
	}
	@PostMapping("/{id}/items")
	@ResponseStatus(HttpStatus.CREATED)
	public PurchaseItem addItem(
	        @PathVariable("id") Long id,
	        @RequestBody AddPurchaseItemRequest request) {

	    return purchaseItemService.addItem(
	        id,
	        request.productId(),
	        request.unitId(),
	        request.quantity(),
	        request.purchasePrice(),
	        request.gstRate()
	    );
	}
	
	@PutMapping("/{id}/items/{itemId}")
	public PurchaseItem updateItem(
	        @PathVariable("id") Long id,
	        @PathVariable("itemId") Long itemId,
	        @RequestBody AddPurchaseItemRequest request) {

	    return purchaseItemService.updateItem(
	        id,
	        itemId,
	        request.productId(),
	        request.unitId(),
	        request.quantity(),
	        request.purchasePrice(),
	        request.gstRate()
	    );
	}

	public record AddPurchaseItemRequest(
	    Long productId,
	    Long unitId,
	    java.math.BigDecimal quantity,
	    java.math.BigDecimal purchasePrice,
	    java.math.BigDecimal gstRate
	) {}	

	@GetMapping("/{id}/items")
	public List<PurchaseItem> getItems(@PathVariable("id") Long id) {
	    return purchaseItemService.getItems(id);
	}
	
	@DeleteMapping("/{id}/items/{itemId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeItem(
	        @PathVariable("id") Long id,
	        @PathVariable("itemId") Long itemId) {
	    purchaseItemService.removeItem(id, itemId);
	}
	
	


}
