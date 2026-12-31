package in.nnmart.common;

import java.time.OffsetDateTime;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
public class HealthController {
    @GetMapping
    public Map<String, Object> health() {
        return Map.of(
            "application", "N&N Mart Retail Billing",
            "status", "UP",
            "timestamp", OffsetDateTime.now().toString()
        );
    }
}
