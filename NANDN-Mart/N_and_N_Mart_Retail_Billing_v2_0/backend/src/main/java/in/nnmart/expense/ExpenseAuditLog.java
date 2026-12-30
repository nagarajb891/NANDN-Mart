package in.nnmart.expense;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "expense_audit_logs")
public class ExpenseAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long expenseId;

    @Column(nullable = false, length = 30)
    private String action;

    @Column(nullable = false, length = 50)
    private String username;

    @Column(nullable = false)
    private Instant occurredAt;

    @Column(length = 500)
    private String details;

    protected ExpenseAuditLog() {
    }

    public ExpenseAuditLog(Long expenseId, String action, String username, Instant occurredAt, String details) {
        this.expenseId = expenseId;
        this.action = action;
        this.username = username;
        this.occurredAt = occurredAt;
        this.details = details;
    }

    public Long getId() {
        return id;
    }

    public Long getExpenseId() {
        return expenseId;
    }

    public String getAction() {
        return action;
    }

    public String getUsername() {
        return username;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }

    public String getDetails() {
        return details;
    }
}
