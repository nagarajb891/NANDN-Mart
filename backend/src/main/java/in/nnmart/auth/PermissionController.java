package in.nnmart.auth;

import java.util.List;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/permissions")
public class PermissionController {

    public record PermissionView(String code, String module, String resource, String action, String description) {
    }

    private final AccessPermissionRepository permissions;

    public PermissionController(AccessPermissionRepository permissions) {
        this.permissions = permissions;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<PermissionView> list() {
        return permissions.findAllByOrderByModuleAscResourceAscActionAsc().stream()
            .map(p -> new PermissionView(p.getCode(), p.getModule(), p.getResource(), p.getAction(),
                p.getDescription()))
            .toList();
    }
}
