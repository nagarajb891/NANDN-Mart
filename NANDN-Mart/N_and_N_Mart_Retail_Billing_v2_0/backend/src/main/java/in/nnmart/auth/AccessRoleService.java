package in.nnmart.auth;

import static in.nnmart.auth.AccessSupport.badRequest;
import static in.nnmart.auth.AccessSupport.conflict;
import static in.nnmart.auth.AccessSupport.notFound;
import static in.nnmart.auth.AccessSupport.roleResource;
import static in.nnmart.auth.AccessSupport.trimToNull;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Service
public class AccessRoleService {

    public record RoleRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 255) String description) {
    }

    public record UpdateRoleRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 255) String description,
        @NotNull Boolean active) {
    }

    public record PermissionsRequest(@NotNull List<String> permissionCodes) {
    }

    public record RoleView(Long id, String name, String description, boolean systemRole, boolean active,
                           long assignedUserCount) {
    }

    private final AccessRoleRepository roles;
    private final AccessUserRoleRepository userRoles;
    private final AccessPermissionRepository permissions;
    private final AccessRolePermissionRepository rolePermissions;
    private final AccessAuditService audit;

    public AccessRoleService(AccessRoleRepository roles,
                             AccessUserRoleRepository userRoles,
                             AccessPermissionRepository permissions,
                             AccessRolePermissionRepository rolePermissions,
                             AccessAuditService audit) {
        this.roles = roles;
        this.userRoles = userRoles;
        this.permissions = permissions;
        this.rolePermissions = rolePermissions;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<RoleView> list() {
        return roles.findAllByOrderByNameAsc().stream().map(this::toView).toList();
    }

    @Transactional
    public RoleView create(RoleRequest request, Authentication actor) {
        String name = request.name().trim();
        if (roles.findByName(name).isPresent()) {
            throw conflict("A role with this name already exists");
        }
        AccessRole role = roles.save(new AccessRole(name, trimToNull(request.description()), false));
        audit.record(actor, "ROLE_CREATED", roleResource(role.getId()), null, snapshot(role));
        return toView(role);
    }

    @Transactional
    public RoleView update(Long id, UpdateRoleRequest request, Authentication actor) {
        AccessRole role = requireRole(id);
        Map<String, Object> before = snapshot(role);

        String name = request.name().trim();
        if (!name.equals(role.getName()) && roles.findByName(name).isPresent()) {
            throw conflict("A role with this name already exists");
        }
        if (role.isSystemRole() && (!name.equals(role.getName()) || !request.active())) {
            throw conflict("System roles cannot be renamed or deactivated");
        }

        role.setName(name);
        role.setDescription(trimToNull(request.description()));
        role.setActive(request.active());

        Map<String, Object> after = snapshot(role);
        boolean deactivated = Boolean.TRUE.equals(before.get("active")) && !role.isActive();
        if (!before.equals(after)) {
            audit.record(actor, deactivated ? "ROLE_DEACTIVATED" : "ROLE_UPDATED", roleResource(id), before, after);
        }
        return toView(role);
    }

    /** Roles are never deleted; DELETE deactivates them so audit history keeps its references. */
    @Transactional
    public void deactivate(Long id, Authentication actor) {
        AccessRole role = requireRole(id);
        if (role.isSystemRole()) {
            throw conflict("System roles cannot be deactivated");
        }
        if (!role.isActive()) {
            return;
        }
        Map<String, Object> before = snapshot(role);
        role.setActive(false);
        audit.record(actor, "ROLE_DEACTIVATED", roleResource(id), before, snapshot(role));
    }

    @Transactional(readOnly = true)
    public List<String> permissionCodes(Long id) {
        requireRole(id);
        return rolePermissions.findByRoleId(id).stream()
            .map(rp -> rp.getPermission().getCode())
            .sorted()
            .toList();
    }

    @Transactional
    public List<String> replacePermissions(Long id, List<String> codes, Authentication actor) {
        AccessRole role = requireRole(id);
        if (role.isSystemRole()) {
            throw conflict("Permissions of system roles cannot be changed");
        }

        if (codes.stream().anyMatch(code -> code == null || code.isBlank())) {
            throw badRequest("Unknown permission code");
        }
        Set<String> target = Set.copyOf(codes);
        Map<String, AccessPermission> catalog = permissions.findAll().stream()
            .collect(Collectors.toMap(AccessPermission::getCode, p -> p));
        if (!catalog.keySet().containsAll(target)) {
            throw badRequest("Unknown permission code");
        }

        List<AccessRolePermission> current = rolePermissions.findByRoleId(id);
        List<String> before = current.stream().map(rp -> rp.getPermission().getCode()).sorted().toList();

        rolePermissions.deleteAll(current.stream()
            .filter(rp -> !target.contains(rp.getPermission().getCode()))
            .toList());

        Set<String> existing = current.stream().map(rp -> rp.getPermission().getCode()).collect(Collectors.toSet());
        rolePermissions.saveAll(target.stream()
            .filter(code -> !existing.contains(code))
            .map(code -> new AccessRolePermission(role, catalog.get(code)))
            .toList());

        List<String> after = target.stream().sorted().toList();
        if (!before.equals(after)) {
            audit.record(actor, "ROLE_PERMISSIONS_CHANGED", roleResource(id),
                Map.of("permissionCodes", before), Map.of("permissionCodes", after));
        }
        return after;
    }

    private AccessRole requireRole(Long id) {
        return roles.findById(id).orElseThrow(() -> notFound("Role not found"));
    }

    private Map<String, Object> snapshot(AccessRole role) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("name", role.getName());
        values.put("description", role.getDescription());
        values.put("active", role.isActive());
        return values;
    }

    private RoleView toView(AccessRole role) {
        return new RoleView(role.getId(), role.getName(), role.getDescription(), role.isSystemRole(),
            role.isActive(), userRoles.countByRoleIdAndUserActive(role.getId(), true));
    }
}
