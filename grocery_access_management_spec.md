# Grocery Management System -- Access Management Module

## 1. Objective

Build an access management module that controls which users can access
specific sections, pages, and actions in the grocery store management
system.

The module should allow an authorized administrator to: - Create and
manage user accounts. - Create roles based on employee
responsibilities. - Assign roles to users. - Configure permissions for
each role. - Review a user's effective permissions. - Track important
access and permission changes.

Use **Role-Based Access Control (RBAC)** as the initial access-control
model.

## 2. Core concepts

### Authentication

Authentication identifies who is accessing the application.

### Authorization

Authorization determines what an authenticated user is allowed to access
or do.

### Role

A role is a named collection of permissions, such as Owner, Manager,
Cashier, Accountant, or Inventory Staff.

### Permission

A permission represents an allowed action on a resource. Examples: -
`billing.view` - `billing.create` - `expenses.view` -
`expenses.approve` - `inventory.products.update`

### Recommended hierarchy

``` text
Application
└── Users
    └── Assigned Roles
        └── Permissions
            └── Modules / Resources / Actions
```

A user may have more than one role. Their effective permissions are the
union of the permissions granted by their assigned roles, unless a
future policy explicitly introduces restrictions.

## 3. Suggested roles

  Role              Responsibilities
  ----------------- -----------------------------------------------------
  Owner             Full access to all application modules and settings
  Manager           Daily store operations and operational approvals
  Cashier           Billing and customer transactions
  Accountant        Expenses, payments, and financial reports
  Inventory Staff   Products, stock, and purchase-related operations

Roles should be configurable. These are starter roles, not fixed
limitations.

## 4. Permission model

Use action-based permissions. At minimum, support:

  Action    Meaning
  --------- -------------------------------------------
  View      Read records and open a section
  Create    Add new records
  Update    Edit existing records
  Delete    Delete or void records, subject to policy
  Export    Download or export data
  Approve   Approve a transaction or request

Permissions should be defined against modules and resources. Examples:

  Module      Resource            Action    Permission code
  ----------- ------------------- --------- -----------------------------
  Billing     Bills               View      `billing.view`
  Billing     Bills               Create    `billing.create`
  Billing     Bills               Update    `billing.update`
  Billing     Bills               Void      `billing.void`
  Expenses    Expenses            View      `expenses.view`
  Expenses    Expenses            Create    `expenses.create`
  Expenses    Expenses            Update    `expenses.update`
  Expenses    Expenses            Approve   `expenses.approve`
  Inventory   Products            View      `inventory.products.view`
  Inventory   Products            Update    `inventory.products.update`
  Reports     Financial reports   View      `reports.financial.view`
  Reports     Financial reports   Export    `reports.financial.export`

Use a unique, stable permission code. Do not allow administrators to
invent arbitrary permission strings in the UI. Administrators should
assign permissions from a predefined permission catalog.

## 5. Frontend design

Create an **Access Management** section under Settings with these
screens:

1.  User Management
2.  Role Management
3.  Permission Management
4.  Access Audit Logs

### 5.1 User Management

Display a searchable and filterable list of users.

Suggested columns: - Name - Username or email - Assigned roles - Account
status - Last login - Created date - Actions

User actions: - Add user - View user details - Edit user details -
Assign or remove roles - Activate or deactivate account - Initiate
password reset

Suggested Add User fields: - Full name - Mobile number - Email address -
Username - Password or invitation flow - Assigned role(s) - Account
status - Optional branch assignment for future multi-branch support

Never display stored password hashes or existing passwords.

### 5.2 Role Management

Display roles with: - Role name - Description - Number of assigned
users - Number of permissions - System/custom role indicator -
Active/inactive status

Role actions: - Create role - View role - Edit role details - Configure
permissions - Deactivate role

Example roles: - Owner - Manager - Cashier - Accountant - Inventory
Staff

Protect critical system roles. The application should prevent accidental
removal of the last active owner or administrator.

### 5.3 Permission Management

When an administrator selects a role, display permissions grouped by
module.

Example permission matrix:

  Module                View   Create   Update   Delete/Void   Export   Approve
  ------------------- ------ -------- -------- ------------- -------- ---------
  Dashboard              Yes       No       No            No       No        No
  Billing                Yes      Yes      Yes            No       No        No
  Products               Yes       No       No            No       No        No
  Purchases               No       No       No            No       No        No
  Inventory              Yes       No       No            No       No        No
  Expenses                No       No       No            No       No        No
  Reports                 No       No       No            No       No        No
  Access Management       No       No       No            No       No        No

The matrix above is an illustrative Cashier role configuration.

UI requirements: - Group permissions by module and resource. - Provide
clear labels and descriptions. - Support selecting and clearing
permissions. - Show unsaved changes. - Require confirmation before
saving sensitive changes. - Show a success or failure result after
saving. - Prevent administrators from granting permissions they are not
authorized to delegate, if delegation restrictions are introduced.

### 5.4 User Access Details

A user's details page should show: - User information - Assigned roles -
Effective permissions - The role that grants each permission - Account
status - Last login - Branch or location scope, if applicable

This helps an administrator understand why a user can access a
particular feature.

### 5.5 Access Audit Logs

Show a searchable history of security-relevant changes.

Suggested columns: - Date and time - Actor - Action - Affected user or
role - Resource - Previous value - New value

Examples: - User account activated or deactivated - Role assigned or
removed - Role permissions changed - Role created or deactivated -
Password reset initiated

Audit records should not expose passwords, tokens, or other secrets.

## 6. Starter role-permission matrix

Use this as a starting point and adjust it to the store's operating
process.

  --------------------------------------------------------------------------------------
  Module       Owner       Manager       Cashier              Accountant   Inventory
                                                                           Staff
  ------------ ----------- ------------- -------------------- ------------ -------------
  Dashboard    Full        View          Limited view         View         Limited view

  Products     Full        Full          View                 View         Full

  Purchases    Full        Full          No access            View         Create/View

  Inventory    Full        Full          View                 View         Full

  Billing      Full        Full          Create/View          View         No access

  Expenses     Full        Create/View   No access            Full         No access

  Customers    Full        Full          Create/View/Update   View         No access

  Suppliers    Full        Full          No access            View         View

  Reports      Full        Operational   Limited              Financial    Inventory

  Access       Full        No access by  No access            No access    No access
  Management               default                                         
  --------------------------------------------------------------------------------------

"Full" should be expanded into the individual actions supported by each
resource. Avoid treating this table as a substitute for the actual
permission catalog.

## 7. Backend-neutral data model

The following relational tables can be implemented in PostgreSQL or
another relational database.

### 7.1 `users`

Stores application user accounts.

  Column          Suggested type                       Description
  --------------- ------------------------------------ -------------------------------
  id              BIGINT, primary key                  User identifier
  full_name       VARCHAR(150)                         User's name
  email           VARCHAR(150), unique where present   Email
  username        VARCHAR(100), unique                 Login name
  password_hash   VARCHAR                              Secure password hash
  is_active       BOOLEAN                              Whether the account is active
  created_at      TIMESTAMP                            Creation time
  updated_at      TIMESTAMP                            Last update time

### 7.2 `roles`

Stores available roles.

  Column           Suggested type         Description
  ---------------- ---------------------- -----------------------------------------
  id               BIGINT, primary key    Role identifier
  name             VARCHAR(100), unique   Role name
  description      TEXT                   Role description
  is_system_role   BOOLEAN                Whether it is a protected built-in role
  is_active        BOOLEAN                Whether the role can be assigned
  created_at       TIMESTAMP              Creation time
  updated_at       TIMESTAMP              Last update time

### 7.3 `permissions`

Stores the predefined permission catalog.

  Column        Suggested type         Description
  ------------- ---------------------- -------------------------------
  id            BIGINT, primary key    Permission identifier
  module        VARCHAR(100)           Module name
  resource      VARCHAR(100)           Resource name
  action        VARCHAR(50)            Allowed action
  code          VARCHAR(150), unique   Stable permission code
  description   TEXT                   Explanation of the permission

### 7.4 `role_permissions`

Maps roles to permissions.

  Column          Suggested type        Description
  --------------- --------------------- ----------------------
  id              BIGINT, primary key   Record identifier
  role_id         BIGINT, foreign key   Role reference
  permission_id   BIGINT, foreign key   Permission reference
  created_at      TIMESTAMP             Assignment time

Add a unique constraint on `(role_id, permission_id)`.

### 7.5 `user_roles`

Maps users to roles.

  Column        Suggested type        Description
  ------------- --------------------- -------------------------------
  id            BIGINT, primary key   Record identifier
  user_id       BIGINT, foreign key   User reference
  role_id       BIGINT, foreign key   Role reference
  assigned_at   TIMESTAMP             Assignment time
  assigned_by   BIGINT, foreign key   Administrator who assigned it

Add a unique constraint on `(user_id, role_id)`.

### 7.6 `audit_logs`

Tracks important access-management changes.

  Column       Suggested type        Description
  ------------ --------------------- --------------------------------
  id           BIGINT, primary key   Audit record identifier
  user_id      BIGINT, foreign key   Actor who performed the action
  action       VARCHAR(100)          Action performed
  resource     VARCHAR(150)          Affected resource
  old_value    JSONB                 Previous state
  new_value    JSONB                 New state
  created_at   TIMESTAMP             Event time

Consider adding an `affected_user_id` or `affected_role_id` where
appropriate. Audit logs should be append-only for normal application
users.

### 7.7 Optional future tables

For multi-branch support: - `branches` - `user_branches`

For more detailed object-level or data-scope access: - `access_scopes` -
`role_scopes` or `user_scopes`

Do not add these until the business requires branch or record-level
restrictions.

## 8. Database relationships

``` text
users
  └── user_roles
        └── roles
              └── role_permissions
                    └── permissions

users
  └── audit_logs
```

Relationship rules: - One user can have multiple roles. - One role can
be assigned to multiple users. - One role can have multiple
permissions. - One permission can belong to multiple roles. - A user's
effective permissions are derived from their assigned roles.

## 9. API capability requirements

These are backend API contracts at a functional level, independent of
any particular backend framework.

### User management

  Method   Endpoint                   Purpose
  -------- -------------------------- --------------------------
  POST     `/api/users`               Create user
  GET      `/api/users`               List users
  GET      `/api/users/{id}`          Get user details
  PUT      `/api/users/{id}`          Update user
  PATCH    `/api/users/{id}/status`   Activate/deactivate user
  PUT      `/api/users/{id}/roles`    Assign roles

### Role management

  Method   Endpoint            Purpose
  -------- ------------------- ------------------
  POST     `/api/roles`        Create role
  GET      `/api/roles`        List roles
  GET      `/api/roles/{id}`   Get role details
  PUT      `/api/roles/{id}`   Update role
  DELETE   `/api/roles/{id}`   Deactivate role

### Permission management

  Method   Endpoint                        Purpose
  -------- ------------------------------- --------------------------------
  GET      `/api/permissions`              List permission catalog
  GET      `/api/roles/{id}/permissions`   Get role permissions
  PUT      `/api/roles/{id}/permissions`   Replace role permissions
  GET      `/api/users/{id}/permissions`   Get effective user permissions

### Current-user access

  ----------------------------------------------------------------------------
  Method                  Endpoint                     Purpose
  ----------------------- ---------------------------- -----------------------
  POST                    `/api/auth/login`            Authenticate user

  POST                    `/api/auth/logout`           End session

  GET                     `/api/auth/me`               Get current user

  GET                     `/api/auth/me/permissions`   Get current user's
                                                       effective permissions
  ----------------------------------------------------------------------------

### Audit logs

  Method   Endpoint                        Purpose
  -------- ------------------------------- ----------------------------------
  GET      `/api/access-audit-logs`        Search access-management history
  GET      `/api/access-audit-logs/{id}`   View an audit record

All endpoints must enforce authorization. Protecting only the frontend
is not sufficient.

## 10. Example permission data

Example permission catalog entries:

``` json
[
  {
    "module": "Billing",
    "resource": "Bills",
    "action": "View",
    "code": "billing.view"
  },
  {
    "module": "Billing",
    "resource": "Bills",
    "action": "Create",
    "code": "billing.create"
  },
  {
    "module": "Expenses",
    "resource": "Expenses",
    "action": "View",
    "code": "expenses.view"
  },
  {
    "module": "Expenses",
    "resource": "Expenses",
    "action": "Create",
    "code": "expenses.create"
  },
  {
    "module": "Expenses",
    "resource": "Expenses",
    "action": "Approve",
    "code": "expenses.approve"
  }
]
```

Example user access response:

``` json
{
  "user": {
    "id": 3,
    "name": "Suresh",
    "roles": ["Cashier"]
  },
  "permissions": [
    "dashboard.view",
    "billing.view",
    "billing.create",
    "billing.update",
    "inventory.products.view"
  ]
}
```

## 11. Frontend and backend interaction

When a user signs in:

1.  Authenticate the user's credentials.
2.  Retrieve the user's active roles.
3.  Retrieve permissions granted by those roles.
4.  Return the user's identity, roles, and effective permissions.
5.  Build the frontend navigation based on those permissions.
6.  Check permissions again on every protected backend operation.

The frontend should: - Hide navigation items the user cannot access. -
Hide or disable unauthorized action buttons. - Protect routes from
accidental navigation. - Display a clear "Access denied" page when
appropriate.

The backend must independently enforce every permission. A user can
modify frontend code or send requests directly, so frontend checks are
only for usability.

## 12. Security and business rules

1.  Store passwords using a secure password-hashing algorithm such as
    Argon2id or bcrypt.
2.  Never store plain-text passwords.
3.  Require authentication for protected application sections.
4.  Enforce authorization on every protected operation.
5.  Validate that the target user and resource are within the current
    user's permitted scope.
6.  Invalidate or refresh permission caches when roles or permissions
    change.
7.  Prevent accidental removal of the last active owner or
    administrator.
8.  Protect built-in system roles from unsafe deletion or modification.
9.  Prefer deactivation or voiding over permanent deletion of important
    records.
10. Maintain audit records for role assignments and permission changes.
11. Never log passwords, access tokens, or other authentication secrets.
12. Define how multiple roles combine. The recommended initial rule is
    that permissions are additive.

## 13. Development phases

### Phase 1 -- Foundation

-   Design the permission catalog.
-   Create the user, role, permission, and mapping tables.
-   Add initial roles and permissions.
-   Establish database constraints and relationships.

### Phase 2 -- User management

-   Create and update users.
-   Activate and deactivate accounts.
-   Assign roles to users.
-   Implement login and session handling.

### Phase 3 -- Role and permission management

-   Create custom roles.
-   Display available permissions.
-   Assign and remove permissions.
-   Display effective user permissions.

### Phase 4 -- Frontend integration

-   Dynamic sidebar.
-   Route protection.
-   Button-level permission checks.
-   Access-denied page.
-   User and role management screens.

### Phase 5 -- Audit and security testing

-   Record access-management changes.
-   Test unauthorized access.
-   Test inactive accounts.
-   Test multiple roles.
-   Test permission changes and cache invalidation.
-   Test object-level and branch-level restrictions if applicable.

## 14. Acceptance criteria

The module is ready for initial release when:

-   An authorized administrator can create and deactivate users.
-   An administrator can create and manage custom roles.
-   An administrator can assign multiple roles to a user.
-   An administrator can configure permissions from the predefined
    catalog.
-   A user's effective permissions are returned correctly.
-   Navigation and action controls reflect the user's permissions.
-   Unauthorized API requests are rejected by the backend.
-   Permission changes take effect without requiring an unsafe
    long-lived cache.
-   Access-management changes are recorded in audit logs.
-   The application prevents removal of the last active owner or
    administrator.

## 15. Recommended implementation decisions

  Area                      Recommendation
  ------------------------- ---------------------------------------
  Access-control model      Role-Based Access Control (RBAC)
  Multiple roles per user   Supported
  Custom roles              Supported
  Permission catalog        Predefined and centrally managed
  Permission granularity    Module, resource, and action
  Frontend access checks    Navigation, routes, and actions
  Security enforcement      Backend authorization
  Database                  PostgreSQL
  Audit history             Append-only audit records
  Future extension          Branch and record-level access scopes

## 16. Final recommendation

Build Access Management as a reusable application module, not as
separate access rules inside Billing, Inventory, Purchases, and
Expenses.

When a new module is introduced: 1. Register its resources and
permissions in the permission catalog. 2. Assign the new permissions to
the appropriate roles. 3. Add frontend visibility and route rules. 4.
Enforce the permissions on the corresponding backend operations. 5. Add
tests for both permitted and denied access.

This approach keeps access management consistent, maintainable, and
extensible as the grocery management system grows.
