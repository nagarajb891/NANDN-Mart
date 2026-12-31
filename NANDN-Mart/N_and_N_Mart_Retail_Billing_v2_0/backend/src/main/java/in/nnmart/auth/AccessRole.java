package in.nnmart.auth;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "roles")
public class AccessRole {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String name;

    @Column(length = 255)
    private String description;

    /** Built-in roles (e.g. Owner) cannot be deleted. */
    @Column(name = "is_system_role", nullable = false)
    private boolean systemRole;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected AccessRole() {
    }

    public AccessRole(String name, String description, boolean systemRole) {
        this.name = name;
        this.description = description;
        this.systemRole = systemRole;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public void setName(String name) { this.name = name; touch(); }
    public void setDescription(String description) { this.description = description; touch(); }
    public void setActive(boolean active) { this.active = active; touch(); }
    public void setSystemRole(boolean systemRole) { this.systemRole = systemRole; touch(); }

    private void touch() { this.updatedAt = Instant.now(); }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public boolean isSystemRole() { return systemRole; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
