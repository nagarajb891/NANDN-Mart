package in.nnmart.auth;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AccessRoleRepository extends JpaRepository<AccessRole, Long> {

    Optional<AccessRole> findByName(String name);

    List<AccessRole> findAllByOrderByNameAsc();
}
