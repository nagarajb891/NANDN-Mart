package in.nnmart.auth;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/roles")
public class AccessRoleController {

    private final AccessRoleService service;

    public AccessRoleController(AccessRoleService service) {
        this.service = service;
    }

    @GetMapping
    public List<AccessRoleService.RoleView> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AccessRoleService.RoleView create(@Valid @RequestBody AccessRoleService.RoleRequest request,
                                             Authentication actor) {
        return service.create(request, actor);
    }

    @PutMapping("/{id}")
    public AccessRoleService.RoleView update(@PathVariable Long id,
                                             @Valid @RequestBody AccessRoleService.UpdateRoleRequest request,
                                             Authentication actor) {
        return service.update(id, request, actor);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable Long id, Authentication actor) {
        service.deactivate(id, actor);
    }

    @GetMapping("/{id}/permissions")
    public List<String> permissions(@PathVariable Long id) {
        return service.permissionCodes(id);
    }

    @PutMapping("/{id}/permissions")
    public List<String> replacePermissions(@PathVariable Long id,
                                           @Valid @RequestBody AccessRoleService.PermissionsRequest request,
                                           Authentication actor) {
        return service.replacePermissions(id, request.permissionCodes(), actor);
    }
}
