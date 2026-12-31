package in.nnmart.auth;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "role_permissions", uniqueConstraints = @UniqueConstraint(
    name = "uk_role_permission", columnNames = {"role_id", "permission_id"}))
public class AccessRolePermission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    private AccessRole role;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "permission_id", nullable = false)
    private AccessPermission permission;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AccessRolePermission() {
    }

    public AccessRolePermission(AccessRole role, AccessPermission permission) {
        this.role = role;
        this.permission = permission;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public AccessRole getRole() { return role; }
    public AccessPermission getPermission() { return permission; }
    public Instant getCreatedAt() { return createdAt; }
}
