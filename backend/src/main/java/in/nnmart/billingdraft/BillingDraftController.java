package in.nnmart.billingdraft;

import java.util.Set;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

@RestController
@RequestMapping("/api/billing-drafts")
public class BillingDraftController {
    private static final Set<String> ACTIVE_STATUSES = Set.of("DRAFT", "STOCK_ISSUE", "READY");
    private final BillingDraftRepository drafts;
    private final ObjectMapper objectMapper;

    public BillingDraftController(BillingDraftRepository drafts, ObjectMapper objectMapper) {
        this.drafts = drafts;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<DraftResponse> get(@PathVariable String sessionId) {
        validateSessionId(sessionId);
        return drafts.findBySessionId(sessionId).map(draft -> ResponseEntity.ok(toResponse(draft)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping
    public List<DraftResponse> list() {
        return drafts.findAllByOrderByUpdatedAtDesc().stream().map(this::toResponse).toList();
    }

    @PutMapping("/{sessionId}")
    @Transactional
    public DraftResponse save(@PathVariable String sessionId, @Valid @RequestBody SaveDraftRequest request) {
        validateSessionId(sessionId);
        if (!ACTIVE_STATUSES.contains(request.status())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Draft status must be DRAFT, STOCK_ISSUE, or READY");
        }
        BillingDraft draft = drafts.findBySessionIdForUpdate(sessionId).orElse(null);
        if (draft != null && !ACTIVE_STATUSES.contains(draft.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A cancelled or completed draft cannot be reopened");
        }
        try {
            String payload = objectMapper.writeValueAsString(request.payload());
            if (draft == null) draft = new BillingDraft(UUID.randomUUID().toString(), sessionId, request.status(), payload);
            draft.setStatus(request.status());
            draft.setPayload(payload);
            draft.touch();
            return toResponse(drafts.save(draft));
        } catch (Exception error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not save order draft", error);
        }
    }

    @PostMapping("/{sessionId}/completed")
    @Transactional
    public ResponseEntity<DraftResponse> complete(@PathVariable String sessionId) {
        validateSessionId(sessionId);
        return drafts.findBySessionIdForUpdate(sessionId).map(draft -> {
            draft.setStatus("COMPLETED");
            draft.touch();
            return ResponseEntity.ok(toResponse(drafts.save(draft)));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{sessionId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable String sessionId) {
        validateSessionId(sessionId);
        BillingDraft draft = drafts.findBySessionIdForUpdate(sessionId).orElse(null);
        if (draft == null) {
            drafts.save(new BillingDraft(UUID.randomUUID().toString(), sessionId, "CANCELLED", "{}"));
            return;
        }
        if (!"CANCELLED".equals(draft.getStatus())) {
            draft.setStatus("CANCELLED");
            draft.touch();
            drafts.save(draft);
        }
    }

    private DraftResponse toResponse(BillingDraft draft) {
        try {
            return new DraftResponse(draft.getId(), draft.getSessionId(), draft.getStatus(),
                    objectMapper.readTree(draft.getPayload()), draft.getUpdatedAt());
        } catch (Exception error) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Stored order draft is invalid", error);
        }
    }

    private void validateSessionId(String sessionId) {
        try {
            UUID.fromString(sessionId);
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid billing session ID");
        }
    }

    public record SaveDraftRequest(
            @NotBlank @Pattern(regexp = "DRAFT|STOCK_ISSUE|READY") String status,
            @NotNull JsonNode payload) {}

    public record DraftResponse(String id, String sessionId, String status, JsonNode payload,
            java.time.OffsetDateTime updatedAt) {}
}
