package in.nnmart.auth;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccessRolePermissionRepository extends JpaRepository<AccessRolePermission, Long> {

    boolean existsByRoleIdAndPermissionId(Long roleId, Long permissionId);

    List<AccessRolePermission> findByRoleId(Long roleId);

    /** Union of permissions across the user's active roles. */
    @Query("select distinct rp.permission.code from AccessRolePermission rp "
        + "where rp.role.active = true "
        + "and rp.role.id in (select ur.role.id from AccessUserRole ur where ur.user.id = :userId)")
    List<String> findActivePermissionCodesForUser(@Param("userId") Long userId);
}
