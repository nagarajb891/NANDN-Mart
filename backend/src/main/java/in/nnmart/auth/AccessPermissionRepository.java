package in.nnmart.auth;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AccessPermissionRepository extends JpaRepository<AccessPermission, Long> {

    Optional<AccessPermission> findByCode(String code);

    List<AccessPermission> findAllByOrderByModuleAscResourceAscActionAsc();
}
