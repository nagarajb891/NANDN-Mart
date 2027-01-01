package in.nnmart.auth;

import java.io.IOException;
import java.util.Map;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;

import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper objectMapper) throws Exception {
        AuthenticationEntryPoint unauthorized = (request, response, ex) ->
            writeJson(response, objectMapper, 401, "Login required");

        AccessDeniedHandler forbidden = (request, response, ex) ->
            writeJson(response, objectMapper, 403, "You do not have permission to do this");

        http
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/", "/index.html", "/assets/**", "/favicon.ico", "/error", "/api/health").permitAll()
                .requestMatchers(HttpMethod.PUT, "/api/settings/**").hasRole("OWNER")
                .requestMatchers(HttpMethod.DELETE,
                    "/api/expenses/**",
                    "/api/expense-categories/**",
                    "/api/recurring-expenses/**").hasRole("OWNER")
                .requestMatchers(HttpMethod.GET,
                    "/api/users/**", "/api/roles/**", "/api/permissions").hasAuthority("access.view")
                .requestMatchers("/api/users/**", "/api/roles/**").hasAuthority("access.manage")
                .requestMatchers("/api/access-audit-logs/**").hasAuthority("access.audit.view")
                .requestMatchers(HttpMethod.GET, "/api/dashboard/**").hasAuthority("dashboard.view")
                .anyRequest().authenticated())
            .httpBasic(basic -> basic.authenticationEntryPoint(unauthorized))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint(unauthorized)
                .accessDeniedHandler(forbidden));

        return http.build();
    }

    private static void writeJson(HttpServletResponse response,
                                  ObjectMapper objectMapper, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        objectMapper.writeValue(response.getOutputStream(), Map.of("message", message));
    }
}
