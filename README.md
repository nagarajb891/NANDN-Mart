# N&N Mart Retail Billing — Version 2.0 (No Product Data)

This is a clean development package based on the supplied Version 1.1 project and Inventory Milestone 1. It intentionally contains **no shop product records, opening-stock CSV, or product seed JSON**. The product catalogue starts empty; products are added through the application.

## Included and currently implemented
- React + Vite frontend and Spring Boot 3.4.5 / Java 21 backend.
- PostgreSQL persistence and health endpoint.
- Product create/list/edit and deactivate/reactivate API and product management screen.
- Product HSN and GST rate fields (GST classification workflow is not yet comprehensive).
- Alternate purchase/sales unit configuration API and UI. In Edit product, Add unit saves immediately; Save product also saves a unit entered in the Extra units fields.
- Direct stock adjustment API/UI and stock movement history.
- Invoice PDF preview service that writes PDFs under `C:/NNMart/Invoices/yyyy-MM-dd`.

## Important: this is not yet a completed production Version 2.0
The following requested features still require implementation and testing: full POS checkout, GST-inclusive line/tax calculation, manager approval for negative stock, pack/loose stock balances, purchase receiving, supplier returns, customer ledger and payment allocation, sales-linked stock deduction, GST/sales/P&L reports, barcode workflow, production deployment and automated backup/restore. The existing stock adjustment endpoint currently blocks negative stock; the agreed manager-approval workflow is not implemented in this package. The PDF endpoint is a preview, not a completed live invoice workflow.

## Requirements
- JDK 21
- Node.js 22
- PostgreSQL 16+
- Maven 3.9+

Java 8 used by other applications on this PC need not be uninstalled. Use JDK 21 only in the terminal used for this project.

## Configure database (new/test database recommended)
Create a PostgreSQL database and application user. Do not point this package at your existing live database for first testing. Set credentials through environment variables; do not use the sample password in production.

Docker is optional. For a local PostgreSQL installation, start its Windows service (for example, `postgresql-x64-16`) and connect as a PostgreSQL administrator to run `database/create-database.sql`. Replace the placeholder password in that script first; it creates the test database `nnmart_v2_test` and user `nnmart_app`.

Alternatively, run the bundled PostgreSQL container with `docker compose up -d postgres` from the project folder. It is available to local database clients at `localhost:5432` (database `nnmart_v2`, user `nnmart_app`); the password is `DB_PASSWORD`, or `password` if unset. If PostgreSQL is already running locally on port 5432, stop it first or change the host-side port mapping in `docker-compose.yml`.

For the local PostgreSQL setup, set these variables in the same PowerShell terminal you use to run the backend:
```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/nnmart_v2_test"
$env:DB_USERNAME = "nnmart_app"
$env:DB_PASSWORD = "YOUR_DATABASE_PASSWORD"
```

## Run backend
Authentication is enabled. Before the first startup, set a strong `ADMIN_PASSWORD` in the
backend terminal to create the initial owner account. The username defaults to `admin`;
set `OWNER_USERNAME` to choose another. Existing users are not changed on later startups.
The application uses HTTP Basic authentication, so use HTTPS on untrusted networks.

```powershell
cd backend
$env:ADMIN_PASSWORD = "YOUR_INITIAL_OWNER_PASSWORD"
mvn spring-boot:run
```
Health endpoint: `http://localhost:8080/api/health`

Expense receipts default to `C:\NNMart\Receipts`; set `EXPENSE_RECEIPT_PATH` to change it.

## Run frontend (second terminal)
```powershell
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```
Open `http://localhost:5173`.

## Safety
- Extract this ZIP into a new folder. Do not overwrite Version 1.1.
- Back up PostgreSQL before testing schema changes.
- This is a development baseline, not approved for live GST billing.
