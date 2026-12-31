package in.nnmart.auth;

import java.util.ArrayList;
import java.util.List;

/**
 * Predefined permission catalog and starter roles from the access management spec.
 * Administrators assign permissions from this catalog only; codes are never invented in the UI.
 */
public final class PermissionCatalog {

    public static final String OWNER_ROLE = "Owner";

    public record Definition(String module, String resource, String action, String code, String description) {
    }

    public record StarterRole(String name, String description, List<String> permissionCodes) {
    }

    public static final List<Definition> PERMISSIONS = List.of(
        def("Dashboard", "Dashboard", "View", "dashboard.view", "View the dashboard"),
        def("Billing", "Bills", "View", "billing.view", "View bills"),
        def("Billing", "Bills", "Create", "billing.create", "Create bills"),
        def("Billing", "Bills", "Update", "billing.update", "Edit bills"),
        def("Billing", "Bills", "Void", "billing.void", "Void bills"),
        def("Inventory", "Products", "View", "inventory.products.view", "View products"),
        def("Inventory", "Products", "Create", "inventory.products.create", "Create products"),
        def("Inventory", "Products", "Update", "inventory.products.update", "Edit products"),
        def("Inventory", "Products", "Delete", "inventory.products.delete", "Delete products"),
        def("Inventory", "Stock", "View", "inventory.stock.view", "View stock and movements"),
        def("Inventory", "Stock", "Adjust", "inventory.stock.adjust", "Adjust stock"),
        def("Purchases", "Purchases", "View", "purchases.view", "View purchases"),
        def("Purchases", "Purchases", "Create", "purchases.create", "Create purchases"),
        def("Purchases", "Purchases", "Update", "purchases.update", "Edit purchases"),
        def("Purchases", "Purchases", "Approve", "purchases.approve", "Approve purchases and returns"),
        def("Purchases", "Purchases", "Delete", "purchases.delete", "Delete purchases"),
        def("Expenses", "Expenses", "View", "expenses.view", "View expenses"),
        def("Expenses", "Expenses", "Create", "expenses.create", "Create expenses"),
        def("Expenses", "Expenses", "Update", "expenses.update", "Edit expenses"),
        def("Expenses", "Expenses", "Approve", "expenses.approve", "Approve expenses"),
        def("Expenses", "Expenses", "Delete", "expenses.delete", "Delete expenses"),
        def("Customers", "Customers", "View", "customers.view", "View customers"),
        def("Customers", "Customers", "Create", "customers.create", "Create customers"),
        def("Customers", "Customers", "Update", "customers.update", "Edit customers"),
        def("Customers", "Customers", "Delete", "customers.delete", "Delete customers"),
        def("Suppliers", "Suppliers", "View", "suppliers.view", "View suppliers"),
        def("Suppliers", "Suppliers", "Create", "suppliers.create", "Create suppliers"),
        def("Suppliers", "Suppliers", "Update", "suppliers.update", "Edit suppliers"),
        def("Suppliers", "Suppliers", "Delete", "suppliers.delete", "Delete suppliers"),
        def("Reports", "Operational reports", "View", "reports.operational.view", "View operational reports"),
        def("Reports", "Financial reports", "View", "reports.financial.view", "View financial reports"),
        def("Reports", "Financial reports", "Export", "reports.financial.export", "Export financial reports"),
        def("Access Management", "Users", "View", "access.view", "Open Access Management"),
        def("Access Management", "Users", "Manage", "access.manage", "Manage users, roles and permissions"),
        def("Access Management", "Audit logs", "View", "access.audit.view", "View access audit logs")
    );

    public static final List<StarterRole> STARTER_ROLES = List.of(
        new StarterRole(OWNER_ROLE, "Complete application access",
            PERMISSIONS.stream().map(Definition::code).toList()),
        new StarterRole("Manager", "Manage daily store operations", List.of(
            "dashboard.view",
            "billing.view", "billing.create", "billing.update", "billing.void",
            "inventory.products.view", "inventory.products.create", "inventory.products.update", "inventory.products.delete",
            "inventory.stock.view", "inventory.stock.adjust",
            "purchases.view", "purchases.create", "purchases.update", "purchases.approve", "purchases.delete",
            "expenses.view", "expenses.create", "expenses.update",
            "customers.view", "customers.create", "customers.update", "customers.delete",
            "suppliers.view", "suppliers.create", "suppliers.update", "suppliers.delete",
            "reports.operational.view")),
        new StarterRole("Cashier", "Billing and customer transactions", List.of(
            "dashboard.view",
            "billing.view", "billing.create",
            "inventory.products.view",
            "inventory.stock.view",
            "customers.view", "customers.create", "customers.update")),
        new StarterRole("Accountant", "Expenses, payments and financial records", List.of(
            "dashboard.view",
            "billing.view",
            "purchases.view",
            "inventory.products.view", "inventory.stock.view",
            "expenses.view", "expenses.create", "expenses.update", "expenses.approve", "expenses.delete",
            "customers.view",
            "suppliers.view",
            "reports.financial.view", "reports.financial.export")),
        new StarterRole("Inventory Staff", "Products, stock and purchase-related operations", List.of(
            "dashboard.view",
            "inventory.products.view", "inventory.products.create", "inventory.products.update", "inventory.products.delete",
            "inventory.stock.view", "inventory.stock.adjust",
            "purchases.view", "purchases.create",
            "suppliers.view",
            "reports.operational.view"))
    );

    private PermissionCatalog() {
    }

    private static Definition def(String module, String resource, String action, String code, String description) {
        return new Definition(module, resource, action, code, description);
    }
}
