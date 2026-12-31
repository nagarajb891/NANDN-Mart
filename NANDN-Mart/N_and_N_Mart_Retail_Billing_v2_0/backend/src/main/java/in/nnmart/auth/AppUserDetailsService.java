package in.nnmart.auth;

import java.util.ArrayList;
import java.util.List;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class AppUserDetailsService implements UserDetailsService {

    private final AppUserRepository users;
    private final AccessRolePermissionRepository rolePermissions;

    public AppUserDetailsService(AppUserRepository users, AccessRolePermissionRepository rolePermissions) {
        this.users = users;
        this.rolePermissions = rolePermissions;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        AppUser user = users.findByUsername(username)
            .orElseThrow(() -> new UsernameNotFoundException("User not found"));

        // Legacy ROLE_OWNER keeps existing hasRole("OWNER") rules working until they move to permissions.
        List<GrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
        for (String code : rolePermissions.findActivePermissionCodesForUser(user.getId())) {
            authorities.add(new SimpleGrantedAuthority(code));
        }

        return User.withUsername(user.getUsername())
            .password(user.getPasswordHash())
            .authorities(authorities)
            .disabled(!user.isActive())
            .build();
    }
}
