package in.nnmart.auth;

import static in.nnmart.auth.AccessSupport.badRequest;
import static in.nnmart.auth.AccessSupport.conflict;
import static in.nnmart.auth.AccessSupport.notFound;
import static in.nnmart.auth.AccessSupport.trimToNull;
import static in.nnmart.auth.AccessSupport.userResource;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Service
public class AppUserAdminService {

    public record CreateUserRequest(
        @NotBlank @Size(max = 100) String fullName,
        @Size(max = 20) String mobile,
        @Email @Size(max = 150) String email,
        @NotBlank @Size(max = 50) String username,
        @NotBlank @Size(min = 8, max = 72, message = "must be 8 to 72 characters") String password,
        Boolean active,
        List<Long> roleIds) {
    }

    public record UpdateUserRequest(
        @NotBlank @Size(max = 100) String fullName,
        @Size(max = 20) String mobile,
        @Email @Size(max = 150) String email,
        @NotBlank @Size(max = 50) String username,
        @Size(min = 8, max = 72, message = "must be 8 to 72 characters") String password) {
    }

    public record RolesRequest(@NotNull List<Long> roleIds) {
    }

    public record StatusRequest(@NotNull Boolean active) {
    }

    public record RoleRef(Long id, String name) {
    }

    public record UserView(Long id, String fullName, String username, String mobile, String email,
                           List<RoleRef> roles, boolean active, Instant lastLoginAt) {
    }

    private final AppUserRepository users;
    private final AccessRoleRepository roles;
    private final AccessUserRoleRepository userRoles;
    private final AccessRolePermissionRepository rolePermissions;
    private final PasswordEncoder passwordEncoder;
    private final AccessAuditService audit;

    public AppUserAdminService(AppUserRepository users,
                               AccessRoleRepository roles,
                               AccessUserRoleRepository userRoles,
                               AccessRolePermissionRepository rolePermissions,
                               PasswordEncoder passwordEncoder,
                               AccessAuditService audit) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.rolePermissions = rolePermissions;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<UserView> list() {
        return users.findAll(Sort.by("displayName")).stream().map(this::toView).toList();
    }

    @Transactional(readOnly = true)
    public List<String> permissionCodes(Long id) {
        requireUser(id);
        return rolePermissions.findActivePermissionCodesForUser(id).stream().sorted().toList();
    }

    @Transactional
    public UserView create(CreateUserRequest request, Authentication actor) {
        String username = request.username().trim();
        if (users.findByUsername(username).isPresent()) {
            throw conflict("Username already exists");
        }
        List<AccessRole> target = resolveRoles(request.roleIds());

        AppUser user = new AppUser(username, request.fullName().trim(),
            passwordEncoder.encode(request.password()), AppUser.Role.STAFF);
        user.setEmail(trimToNull(request.email()));
        user.setMobile(trimToNull(request.mobile()));
        user.setActive(request.active() == null || request.active());
        user = users.save(user);

        applyRoles(user, target, actor);
        audit.record(actor, "USER_CREATED", userResource(user.getId()), null, snapshot(user));
        return toView(user);
    }

    @Transactional
    public UserView update(Long id, UpdateUserRequest request, Authentication actor) {
        AppUser user = requireUser(id);
        Map<String, Object> before = snapshot(user);

        String username = request.username().trim();
        if (users.existsByUsernameAndIdNot(username, id)) {
            throw conflict("Username already exists");
        }
        user.setUsername(username);
        user.setDisplayName(request.fullName().trim());
        user.setEmail(trimToNull(request.email()));
        user.setMobile(trimToNull(request.mobile()));

        boolean passwordChanged = StringUtils.hasText(request.password());
        if (passwordChanged) {
            user.setPasswordHash(passwordEncoder.encode(request.password()));
        }

        Map<String, Object> after = snapshot(user);
        if (!before.equals(after)) {
            audit.record(actor, "USER_UPDATED", userResource(id), before, after);
        }
        if (passwordChanged) {
            // The hash itself is never written to the audit log.
            audit.record(actor, "USER_PASSWORD_RESET", userResource(id), null, Map.of("username", username));
        }
        return toView(user);
    }

    @Transactional
    public UserView replaceRoles(Long id, List<Long> roleIds, Authentication actor) {
        AppUser user = requireUser(id);
        List<String> before = roleNames(user.getId());
        List<AccessRole> target = resolveRoles(roleIds);

        boolean ownerAfter = target.stream().anyMatch(AppUserAdminService::isOwnerRole);
        guardLastOwner(user, ownerAfter, user.isActive());

        applyRoles(user, target, actor);
        List<String> after = target.stream().map(AccessRole::getName).sorted().toList();
        if (!before.equals(after)) {
            audit.record(actor, "USER_ROLES_CHANGED", userResource(id),
                Map.of("roles", before), Map.of("roles", after));
        }
        return toView(user);
    }

    @Transactional
    public UserView setStatus(Long id, boolean active, Authentication actor) {
        AppUser user = requireUser(id);
        if (user.isActive() == active) {
            return toView(user);
        }
        guardLastOwner(user, ownerAssigned(user), active);

        Map<String, Object> before = Map.of("active", user.isActive());
        user.setActive(active);
        audit.record(actor, "USER_STATUS_CHANGED", userResource(id), before, Map.of("active", active));
        return toView(user);
    }

    private AppUser requireUser(Long id) {
        return users.findById(id).orElseThrow(() -> notFound("User not found"));
    }

    private List<AccessRole> resolveRoles(List<Long> roleIds) {
        if (roleIds == null || roleIds.isEmpty()) {
            return List.of();
        }
        Set<Long> ids = new LinkedHashSet<>();
        roleIds.stream().filter(Objects::nonNull).forEach(ids::add);
        List<AccessRole> found = roles.findAllById(ids);
        if (found.size() != ids.size() || found.stream().anyMatch(role -> !role.isActive())) {
            throw badRequest("Choose active roles only");
        }
        return found;
    }

    /** Syncs user_roles to the target set and keeps the legacy OWNER/STAFF flag consistent with it. */
    private void applyRoles(AppUser user, List<AccessRole> target, Authentication actor) {
        Set<Long> targetIds = new LinkedHashSet<>();
        target.forEach(role -> targetIds.add(role.getId()));

        List<AccessUserRole> current = userRoles.findByUserId(user.getId());
        Set<Long> currentIds = new LinkedHashSet<>();
        current.forEach(link -> currentIds.add(link.getRole().getId()));

        List<AccessUserRole> removed = current.stream()
            .filter(link -> !targetIds.contains(link.getRole().getId()))
            .toList();
        userRoles.deleteAll(removed);

        AppUser actorUser = actor == null ? null : users.findByUsername(actor.getName()).orElse(null);
        List<AccessUserRole> added = target.stream()
            .filter(role -> !currentIds.contains(role.getId()))
            .map(role -> new AccessUserRole(user, role, actorUser))
            .toList();
        userRoles.saveAll(added);

        user.setRole(target.stream().anyMatch(AppUserAdminService::isOwnerRole)
            ? AppUser.Role.OWNER : AppUser.Role.STAFF);
    }

    /** Blocks changes that would leave the system without an active Owner. */
    private void guardLastOwner(AppUser user, boolean ownerAfter, boolean activeAfter) {
        if (ownerAfter && activeAfter) {
            return;
        }
        Optional<AccessRole> owner = ownerRole();
        if (owner.isEmpty() || !user.isActive() || !ownerAssigned(user)) {
            return;
        }
        if (userRoles.countByRoleIdAndUserActive(owner.get().getId(), true) <= 1) {
            throw conflict("At least one active Owner is required");
        }
    }

    private boolean ownerAssigned(AppUser user) {
        return ownerRole().map(role -> userRoles.existsByUserIdAndRoleId(user.getId(), role.getId())).orElse(false);
    }

    private Optional<AccessRole> ownerRole() {
        return roles.findByName(PermissionCatalog.OWNER_ROLE);
    }

    private static boolean isOwnerRole(AccessRole role) {
        return PermissionCatalog.OWNER_ROLE.equals(role.getName());
    }

    private List<String> roleNames(Long userId) {
        return userRoles.findByUserId(userId).stream()
            .map(link -> link.getRole().getName())
            .sorted()
            .toList();
    }

    private Map<String, Object> snapshot(AppUser user) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("fullName", user.getDisplayName());
        values.put("username", user.getUsername());
        values.put("mobile", user.getMobile());
        values.put("email", user.getEmail());
        values.put("active", user.isActive());
        values.put("roles", roleNames(user.getId()));
        return values;
    }

    private UserView toView(AppUser user) {
        List<RoleRef> roleRefs = userRoles.findByUserId(user.getId()).stream()
            .map(link -> new RoleRef(link.getRole().getId(), link.getRole().getName()))
            .sorted((a, b) -> a.name().compareToIgnoreCase(b.name()))
            .toList();
        return new UserView(user.getId(), user.getDisplayName(), user.getUsername(), user.getMobile(),
            user.getEmail(), roleRefs, user.isActive(), user.getLastLoginAt());
    }
}
