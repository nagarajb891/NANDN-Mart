
package in.nnmart.inventory;

import java.util.Map;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/inventory/batches")
public class InventoryBatchController {

    private final InventoryBatchService batchService;

    public InventoryBatchController(InventoryBatchService batchService) {
        this.batchService = batchService;
    }

    @PostMapping("/initialize-opening-stock")
    public Map<String, Object> initializeOpeningStock() {

        int created = batchService.initializeOpeningBatches();

        return Map.of(
            "message", "Opening stock initialization completed",
            "batchesCreated", created
        );
    }
}
