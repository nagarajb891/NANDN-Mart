package in.nnmart.auth;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserRepository users;

    public AuthController(AppUserRepository users) {
        this.users = users;
    }

    @GetMapping("/me")
    public Map<String, String> me(Authentication authentication) {
        AppUser user = users.findByUsername(authentication.getName())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Login required"));

        return Map.of(
            "username", user.getUsername(),
            "displayName", user.getDisplayName(),
            "role", user.getRole().name());
    }

    /** Permission codes granted to the current user (excludes the legacy ROLE_ authorities). */
    @GetMapping("/me/permissions")
    public List<String> myPermissions(Authentication authentication) {
        return authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(authority -> !authority.startsWith("ROLE_"))
            .sorted()
            .toList();
    }
}
