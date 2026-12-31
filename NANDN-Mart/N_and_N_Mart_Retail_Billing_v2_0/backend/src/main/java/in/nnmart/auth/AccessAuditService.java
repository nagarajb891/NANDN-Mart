package in.nnmart.auth;

import java.time.Instant;
import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class AccessAuditService {

    public record AuditLogView(Long id, Instant createdAt, String username, String action,
                               String resource, JsonNode oldValue, JsonNode newValue) {
    }

    private final AccessAuditLogRepository logs;
    private final AppUserRepository users;
    private final ObjectMapper objectMapper;

    public AccessAuditService(AccessAuditLogRepository logs, AppUserRepository users, ObjectMapper objectMapper) {
        this.logs = logs;
        this.users = users;
        this.objectMapper = objectMapper;
    }

    /** Callers must pass only non-secret fields in before/after (never password hashes or tokens). */
    public void record(Authentication actor, String action, String resource, Object before, Object after) {
        AppUser actorUser = actor == null ? null : users.findByUsername(actor.getName()).orElse(null);
        logs.save(new AccessAuditLog(actorUser, action, resource, toJson(before), toJson(after)));
    }

    @Transactional(readOnly = true)
    public List<AuditLogView> recent() {
        return logs.findTop200ByOrderByCreatedAtDescIdDesc().stream()
            .map(log -> new AuditLogView(
                log.getId(),
                log.getCreatedAt(),
                log.getActor() == null ? null : log.getActor().getUsername(),
                log.getAction(),
                log.getResource(),
                parse(log.getOldValue()),
                parse(log.getNewValue())))
            .toList();
    }

    private String toJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not serialize audit value", e);
        }
    }

    private JsonNode parse(String json) {
        if (json == null) {
            return null;
        }
        try {
            return objectMapper.readTree(json);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored audit value is not valid JSON", e);
        }
    }
}
