package in.nnmart.auth;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/users")
public class AppUserController {

    private final AppUserAdminService service;

    public AppUserController(AppUserAdminService service) {
        this.service = service;
    }

    @GetMapping
    public List<AppUserAdminService.UserView> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppUserAdminService.UserView create(@Valid @RequestBody AppUserAdminService.CreateUserRequest request,
                                               Authentication actor) {
        return service.create(request, actor);
    }

    @PutMapping("/{id}")
    public AppUserAdminService.UserView update(@PathVariable Long id,
                                               @Valid @RequestBody AppUserAdminService.UpdateUserRequest request,
                                               Authentication actor) {
        return service.update(id, request, actor);
    }

    @PutMapping("/{id}/roles")
    public AppUserAdminService.UserView replaceRoles(@PathVariable Long id,
                                                     @Valid @RequestBody AppUserAdminService.RolesRequest request,
                                                     Authentication actor) {
        return service.replaceRoles(id, request.roleIds(), actor);
    }

    @PatchMapping("/{id}/status")
    public AppUserAdminService.UserView setStatus(@PathVariable Long id,
                                                  @Valid @RequestBody AppUserAdminService.StatusRequest request,
                                                  Authentication actor) {
        return service.setStatus(id, request.active(), actor);
    }

    @GetMapping("/{id}/permissions")
    public List<String> permissions(@PathVariable Long id) {
        return service.permissionCodes(id);
    }
}
