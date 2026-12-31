package in.nnmart.auth;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "user_roles", uniqueConstraints = @UniqueConstraint(
    name = "uk_user_role", columnNames = {"user_id", "role_id"}))
public class AccessUserRole {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    private AccessRole role;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    /** Null when assigned by the system (e.g. startup backfill). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_by")
    private AppUser assignedBy;

    protected AccessUserRole() {
    }

    public AccessUserRole(AppUser user, AccessRole role, AppUser assignedBy) {
        this.user = user;
        this.role = role;
        this.assignedBy = assignedBy;
        this.assignedAt = Instant.now();
    }

    public Long getId() { return id; }
    public AppUser getUser() { return user; }
    public AccessRole getRole() { return role; }
    public Instant getAssignedAt() { return assignedAt; }
    public AppUser getAssignedBy() { return assignedBy; }
}
