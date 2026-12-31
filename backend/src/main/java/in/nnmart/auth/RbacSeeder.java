package in.nnmart.auth;

import java.util.HashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Syncs the permission catalog, creates starter roles, and backfills the Owner role
 * for legacy {@code app_users} rows with role OWNER. Runs after {@link AppUserSeeder}.
 */
@Component
@Order(10)
public class RbacSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(RbacSeeder.class);

    private final AccessPermissionRepository permissions;
    private final AccessRoleRepository roles;
    private final AccessRolePermissionRepository rolePermissions;
    private final AccessUserRoleRepository userRoles;
    private final AppUserRepository users;

    public RbacSeeder(AccessPermissionRepository permissions,
                      AccessRoleRepository roles,
                      AccessRolePermissionRepository rolePermissions,
                      AccessUserRoleRepository userRoles,
                      AppUserRepository users) {
        this.permissions = permissions;
        this.roles = roles;
        this.rolePermissions = rolePermissions;
        this.userRoles = userRoles;
        this.users = users;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Map<String, AccessPermission> byCode = syncPermissions();
        Map<String, AccessRole> byName = syncStarterRoles(byCode);
        backfillOwners(byName.get(PermissionCatalog.OWNER_ROLE));
    }

    private Map<String, AccessPermission> syncPermissions() {
        Map<String, AccessPermission> byCode = new HashMap<>();
        for (PermissionCatalog.Definition d : PermissionCatalog.PERMISSIONS) {
            AccessPermission p = permissions.findByCode(d.code()).orElseGet(() -> permissions.save(
                new AccessPermission(d.module(), d.resource(), d.action(), d.code(), d.description())));
            byCode.put(d.code(), p);
        }
        return byCode;
    }

    /**
     * Creates each starter role once with its starter grants. Owner is kept complete on every
     * startup so new catalog entries are always granted to it. Other roles are never overwritten,
     * so admin edits made in the UI persist.
     */
    private Map<String, AccessRole> syncStarterRoles(Map<String, AccessPermission> byCode) {
        Map<String, AccessRole> byName = new HashMap<>();
        for (PermissionCatalog.StarterRole sr : PermissionCatalog.STARTER_ROLES) {
            boolean isOwner = PermissionCatalog.OWNER_ROLE.equals(sr.name());
            AccessRole role = roles.findByName(sr.name()).orElse(null);
            boolean created = role == null;
            if (created) {
                role = roles.save(new AccessRole(sr.name(), sr.description(), isOwner));
                log.info("Created starter role '{}'", sr.name());
            } else if (role.isSystemRole() != isOwner) {
                // Only Owner is a system role; correct rows created by earlier versions of this seeder.
                role.setSystemRole(isOwner);
            }
            if (created || isOwner) {
                for (String code : sr.permissionCodes()) {
                    AccessPermission p = byCode.get(code);
                    if (p != null && !rolePermissions.existsByRoleIdAndPermissionId(role.getId(), p.getId())) {
                        rolePermissions.save(new AccessRolePermission(role, p));
                    }
                }
            }
            byName.put(sr.name(), role);
        }
        return byName;
    }

    private void backfillOwners(AccessRole ownerRole) {
        if (ownerRole == null) {
            return;
        }
        for (AppUser user : users.findAll()) {
            if (user.getRole() == AppUser.Role.OWNER && !userRoles.existsByUserId(user.getId())) {
                userRoles.save(new AccessUserRole(user, ownerRole, null));
                log.info("Assigned Owner role to '{}'", user.getUsername());
            }
        }
    }
}
