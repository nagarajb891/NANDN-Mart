package in.nnmart.auth;

import jakarta.persistence.*;

/** One entry in the predefined permission catalog. Rows are synced by {@link RbacSeeder}. */
@Entity
@Table(name = "permissions")
public class AccessPermission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String module;

    @Column(nullable = false, length = 100)
    private String resource;

    @Column(nullable = false, length = 50)
    private String action;

    @Column(nullable = false, unique = true, length = 150)
    private String code;

    @Column(nullable = false, length = 255)
    private String description;

    protected AccessPermission() {
    }

    public AccessPermission(String module, String resource, String action, String code, String description) {
        this.module = module;
        this.resource = resource;
        this.action = action;
        this.code = code;
        this.description = description;
    }

    public Long getId() { return id; }
    public String getModule() { return module; }
    public String getResource() { return resource; }
    public String getAction() { return action; }
    public String getCode() { return code; }
    public String getDescription() { return description; }
}
