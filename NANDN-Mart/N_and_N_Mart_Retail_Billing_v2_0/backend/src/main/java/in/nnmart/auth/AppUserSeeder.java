package in.nnmart.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Order(5)
public class AppUserSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AppUserSeeder.class);

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final String ownerUsername;
    private final String ownerPassword;

    public AppUserSeeder(
            AppUserRepository users,
            PasswordEncoder passwordEncoder,
            @Value("${nnmart.auth.owner-username}") String ownerUsername,
            @Value("${nnmart.auth.owner-password:}") String ownerPassword) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.ownerUsername = ownerUsername;
        this.ownerPassword = ownerPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.count() > 0) {
            return;
        }
        if (ownerPassword == null || ownerPassword.isBlank()) {
            log.warn("No users exist. Set ADMIN_PASSWORD and restart to create the owner account '{}'.", ownerUsername);
            return;
        }
        users.save(new AppUser(
            ownerUsername,
            "Owner",
            passwordEncoder.encode(ownerPassword),
            AppUser.Role.OWNER));
        log.info("Created owner account '{}'", ownerUsername);
    }
}
