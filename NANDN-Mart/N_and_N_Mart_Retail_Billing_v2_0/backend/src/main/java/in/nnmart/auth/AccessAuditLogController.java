package in.nnmart.auth;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/access-audit-logs")
public class AccessAuditLogController {

    private final AccessAuditService audit;

    public AccessAuditLogController(AccessAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public List<AccessAuditService.AuditLogView> list() {
        return audit.recent();
    }
}
