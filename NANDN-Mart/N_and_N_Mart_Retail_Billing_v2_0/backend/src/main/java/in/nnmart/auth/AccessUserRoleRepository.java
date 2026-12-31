package in.nnmart.auth;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AccessUserRoleRepository extends JpaRepository<AccessUserRole, Long> {

    List<AccessUserRole> findByUserId(Long userId);

    boolean existsByUserId(Long userId);

    boolean existsByUserIdAndRoleId(Long userId, Long roleId);

    long countByRoleId(Long roleId);

    long countByRoleIdAndUserActive(Long roleId, boolean active);
}
