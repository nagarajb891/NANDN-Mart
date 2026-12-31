# N&N Mart Dashboard: Design, Roadmap and Recommendations

The dashboard is the central business monitoring screen. When the application opens, the user should immediately see how the shop is performing financially and operationally.

The dashboard should answer:

1. How much sales did we generate today?
2. How many orders did we receive?
3. How much profit did we make?
4. How much money did we spend?
5. How much money is pending from customers?
6. Which products are selling the most?
7. Which products are running out of stock?
8. How much money did we collect through Cash, UPI and Bank?
9. How are we performing compared with yesterday or last month?

The dashboard is divided into six sections:

- Business Overview
- Sales & Orders
- Profit & Expenses
- Inventory Insights
- Customer Insights
- Financial Overview

## 0. Frontend design

### Layout

- **Header:** "Dashboard" with the subtitle "Welcome back! Here's your store overview." and a "Live overview" indicator.
- **Business Overview cards:** Today's Sales, Gross Profit, Today's Orders, Customer Dues. Each card shows a period label (for example "Today") and a percentage change against the previous period (for example "+12.5%").
- **Sales & Profit Trend:** line chart of sales and gross profit over seven days, in rupees.
- **Today's Sales by Payment Method:** Cash, UPI and Bank amounts.
- **Top Selling Products:** table of product, quantity sold (kg) and sales.
- **Inventory Alerts:** low-stock and out-of-stock items with the remaining quantity.

The sample figures in these examples are illustrative, not actual store transactions.

### Section contents

#### A. Business overview

This is the first section visible after login.

| KPI | Description |
|---|---|
| Total Sales | Total sales amount |
| Total Orders | Number of completed orders |
| Gross Profit | Sales minus cost of goods sold |
| Net Operating Profit | Gross profit minus operating expenses |
| Total Expenses | Shop operating expenses |
| Customer Dues | Amount customers still owe |
| Supplier Payables | Amount pending to suppliers |
| Average Order Value | Average value of an order |

Show four primary cards at the top: Today's Sales, Today's Orders, Today's Gross Profit and Today's Expenses. Show Net Operating Profit and outstanding balances below them.

#### B. Sales and orders analytics

Include:

- Total orders today, completed orders, cancelled orders and returned orders.
- Average order value.
- Sales by day, week and month.
- Sales by product and by category.
- Peak sales hours.
- Sales by employee.

Peak hours are useful for planning staff. For example:

| Time | Orders |
|---|---|
| 8 AM – 10 AM | 12 |
| 10 AM – 12 PM | 18 |
| 12 PM – 2 PM | 8 |
| 4 PM – 6 PM | 25 |
| 6 PM – 8 PM | 32 |

#### C. Profit and expense analytics

Sales alone do not show whether the business is profitable. Show:

- Total revenue.
- Cost of goods sold (COGS).
- Gross profit.
- Operating expenses.
- Net operating profit.
- Profit margin.
- Expense ratio.

Formulas:

$$Gross\ Profit = Net\ Sales - COGS$$

$$Net\ Operating\ Profit = Gross\ Profit - Operating\ Expenses$$

$$Gross\ Profit\ Margin = \frac{Gross\ Profit}{Net\ Sales} \times 100$$

Example:

| Particulars | Amount |
|---|---|
| Net sales | ₹5,00,000 |
| Cost of goods sold | ₹4,00,000 |
| Gross profit | ₹1,00,000 |
| Operating expenses | ₹30,000 |
| Net operating profit | ₹70,000 |

This is an operating-profit estimate before interest, tax and other adjustments.

#### D. Inventory insights

For a grains and grocery shop, show:

- Total products and total stock quantity.
- Inventory valuation.
- Low-stock and out-of-stock products.
- Fast-moving and slow-moving products.
- Products not sold for 30 days.
- Products approaching expiry, where applicable.

Example:

| Product | Available stock | Status |
|---|---|---|
| Rice | 150 kg | Good |
| Toor Dal | 8 kg | Low |
| Wheat | 0 kg | Out of stock |
| Moong Dal | 60 kg | Good |

Reorder recommendations are also useful. For example: "Toor Dal average daily sales are 5 kg. Current stock is 8 kg. Consider purchasing more."

#### E. Customer insights

Show:

- Total customers and new customers this month.
- Repeat customers.
- Highest-purchasing customers.
- Customer outstanding balances.
- Average customer purchase value.
- Frequently purchased products.

Purchase frequency is especially useful for a grocery shop. For example, identify customers who buy rice every 15 days or monthly, to support retention and stock planning.

#### F. Financial overview

This section shows how money moves through the business.

| Metric | Description |
|---|---|
| Cash received | Actual cash collections |
| UPI received | UPI collections |
| Bank received | Bank collections |
| Customer credit | Credit sales |
| Customer dues | Outstanding receivables |
| Supplier dues | Outstanding payables |
| Total purchases | Goods purchased |
| Total expenses | Operating costs |

Keep sales, collections and profit separate. A credit sale increases sales and customer receivables, but does not increase cash received.

### Dashboard filters

Provide date filters at the top: Today, Week, Month, Year and Custom.

Also consider:

- Comparison with the previous period.
- Filter by employee.
- Filter by product category.
- Filter by payment method.
- Filter by branch, if the business expands.

## 0.1 Backend design

Make the dashboard a separate module. It should not own or duplicate sales, purchase, inventory or expense data. It should **aggregate information from the existing business modules**.

### Architecture

```
Dashboard Frontend
  -> Dashboard API Layer
     -> Dashboard Service
        -> Sales Repository
        -> Purchase Repository
        -> Inventory Repository
        -> Expense Repository
        -> Customer Repository
           -> PostgreSQL (Dashboard Aggregation)
```

| Component | Responsibility |
|---|---|
| Dashboard API layer | Accept filters and return dashboard data |
| Dashboard Service | Coordinate dashboard calculations |
| Sales Repository | Retrieve sales and order data |
| Purchase Repository | Retrieve purchase data |
| Inventory Repository | Retrieve stock and valuation |
| Expense Repository | Retrieve operating expenses |
| Customer Repository | Retrieve customer insights |
| Dashboard Aggregation | Combine results into the dashboard response |

### Tables used

These are proposed names. Reuse existing tables where they already serve the same purpose.

| Table | Dashboard usage |
|---|---|
| `sales` | Sales amount and order count |
| `sale_items` | Product-wise sales and COGS |
| `products` | Product details and categories |
| `inventory` | Available stock |
| `stock_movements` | Stock changes and valuation |
| `purchases` | Purchase totals |
| `purchase_items` | Purchase quantities and costs |
| `expenses` | Operating expenses |
| `expense_payments` | Actual expense payments |
| `customers` | Customer information |
| `customer_payments` | Money collected from customers |
| `suppliers` | Supplier information |
| `supplier_payments` | Money paid to suppliers |

Minimum columns for `sales`:

| Column | Type |
|---|---|
| id | BIGINT |
| invoice_number | VARCHAR |
| customer_id | BIGINT |
| sale_date | TIMESTAMP |
| subtotal | NUMERIC(12,2) |
| discount_amount | NUMERIC(12,2) |
| tax_amount | NUMERIC(12,2) |
| total_amount | NUMERIC(12,2) |
| status | VARCHAR |
| created_by | BIGINT |

Minimum columns for `sale_items`:

| Column | Type |
|---|---|
| id | BIGINT |
| sale_id | BIGINT |
| product_id | BIGINT |
| quantity | NUMERIC(12,3) |
| unit_price | NUMERIC(12,2) |
| unit_cost | NUMERIC(12,2) |
| discount_amount | NUMERIC(12,2) |
| line_total | NUMERIC(12,2) |

`unit_cost` is needed to calculate profit at the time of sale. If product costs change with purchases, use one consistent costing method, such as weighted average cost or FIFO.

### API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/dashboard/overview` | Main KPI cards |
| GET | `/api/dashboard/sales` | Sales and order analytics |
| GET | `/api/dashboard/profit-loss` | Profit and expenses |
| GET | `/api/dashboard/inventory` | Stock insights |
| GET | `/api/dashboard/customers` | Customer analytics |
| GET | `/api/dashboard/financial` | Cash flow and dues |
| GET | `/api/dashboard/top-products` | Best-selling products |
| GET | `/api/dashboard/alerts` | Low-stock and other alerts |

Common query parameters:

```
?from_date=2026-12-01
&to_date=2026-12-31
&employee_id=2
&payment_method=CASH
```

Apply only the filters relevant to each endpoint.

### Example response

`GET /api/dashboard/overview?period=today`

```json
{
  "period": {
    "from_date": "2026-12-31",
    "to_date": "2026-12-31"
  },
  "sales": {
    "total_sales": 18500,
    "total_orders": 42,
    "average_order_value": 440.48,
    "cancelled_orders": 1
  },
  "profit": {
    "gross_profit": 3800,
    "operating_expenses": 1200,
    "net_operating_profit": 2600,
    "gross_profit_margin": 20.54
  },
  "payments": {
    "cash": 8000,
    "upi": 7000,
    "bank": 2000,
    "credit_sales": 1500
  },
  "receivables": {
    "customer_pending": 5200
  },
  "inventory": {
    "total_products": 120,
    "low_stock_products": 8,
    "out_of_stock_products": 2
  }
}
```

These are sample values that illustrate the structure only.

## 0.2 Calculations

Implement these centrally so the dashboard and reports use the same definitions.

1. **Total sales:** sum of completed sale amounts. Account for discounts, returns and cancelled transactions consistently.
2. **Total orders:**

```sql
SELECT COUNT(*)
FROM sales
WHERE status = 'COMPLETED'
AND sale_date >= :from_date
AND sale_date < :to_date_exclusive;
```

Use a half-open range (`< :to_date_exclusive`) so the whole final day is included.

3. **COGS:** $$COGS = \sum (Quantity\ Sold \times Unit\ Cost)$$
4. **Gross profit:** $$Gross\ Profit = Net\ Sales - COGS$$
5. **Net operating profit:** $$Net\ Operating\ Profit = Gross\ Profit - Operating\ Expenses$$
6. **Average order value:** $$AOV = \frac{Net\ Sales}{Completed\ Orders}$$
7. **Customer pending amount:** $$Pending = Total\ Receivable - Amount\ Collected$$
8. **Low-stock products:** compare available stock with each product's reorder level.

```sql
SELECT
    p.id,
    p.name,
    i.available_quantity,
    p.reorder_level
FROM products p
JOIN inventory i ON i.product_id = p.id
WHERE i.available_quantity <= p.reorder_level;
```

The exact query depends on the inventory schema, including whether stock is tracked by batch or location.

## 0.3 Performance

- Create reusable SQL aggregation queries.
- Add PostgreSQL indexes on transaction dates, statuses and foreign keys.
- Cache frequently used dashboard summaries.
- Invalidate or refresh affected summaries after sales, returns, purchases and expenses.
- Use materialized views for expensive historical reports if needed.
- Keep today's operational numbers fresh.
- Paginate detailed tables instead of returning every transaction.

For a small grocery shop, start with ordinary SQL queries. A separate analytics database or data warehouse is probably not needed initially.

## 1. Development roadmap

Implement the dashboard in these phases.

### Phase 1: Basic dashboard

- Today's sales
- Total orders
- Gross profit
- Total expenses
- Customer pending amount
- Date filters

### Phase 2: Sales analytics

- Daily, weekly and monthly sales charts
- Top-selling products
- Average order value
- Employee-wise sales
- Peak sales hours

### Phase 3: Profit and financial analytics

- COGS
- Gross profit
- Net operating profit
- Expense breakdown
- Cash, UPI and bank collections
- Customer and supplier dues

### Phase 4: Inventory insights

- Low-stock alerts
- Out-of-stock alerts
- Fast-moving products
- Slow-moving products
- Inventory valuation

### Phase 5: Business intelligence

- Customer purchasing behaviour
- Sales forecasting
- Reorder recommendations
- Monthly performance comparison
- Unusual expense detection

## 2. Grain-shop specific features

These three features would make the dashboard much more useful for a grains shop.

### 2.1 Product-wise profit

Do not only show which product sells the most. Show which product generates the highest profit.

Example: Rice may generate more revenue, while Toor Dal may generate a higher profit margin.

### 2.2 Purchase price vs selling price

Track changes in wholesale purchase prices and compare them with selling prices.

This shows when the profit margin is shrinking.

### 2.3 Daily quantity sold

Show how many kilograms of rice, wheat, dal and other grains were sold.

This shows actual demand and helps plan purchases.

## 3. Recommended dashboard layout

Do not overload the first screen with too many charts.

| Position | Dashboard component |
|---|---|
| Top | Date filter and comparison |
| Row 1 | Sales, Orders, Gross Profit, Expenses |
| Row 2 | Net Operating Profit, Customer Dues, Supplier Dues |
| Row 3 | Sales and Profit Trend |
| Row 4 | Top Selling Products and Product-wise Profit |
| Row 5 | Inventory Alerts and Reorder Recommendations |
| Row 6 | Payment Collection Summary |
| Row 7 | Customer Insights and Recent Transactions |

## 4. Accounting considerations

- **Use the cost of goods actually sold, not the total purchases in the month, to calculate profit.** Otherwise profit is misstated whenever stock is bought in one month and sold in another.
- **Separate cash collected from sales made on credit.** Otherwise the dashboard shows misleading profit and cash figures.

## 5. Architecture decision

Make the dashboard a **read-only analytics module** initially. All transactions are managed in their respective modules (sales, purchases, expenses, customers, suppliers). This keeps the architecture clean and the financial calculations consistent.
