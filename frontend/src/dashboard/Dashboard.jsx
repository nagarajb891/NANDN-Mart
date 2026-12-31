import { useEffect, useMemo, useState } from 'react'
import { IndianRupee, ReceiptText, TrendingUp, Wallet, CircleDollarSign, Users } from 'lucide-react'
import { money } from '../services/format'
import './Dashboard.css'

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'Overall' },
  { id: 'custom', label: 'Custom' },
]

const pad = n => String(n).padStart(2, '0')
const ALL_TIME_FROM = '2000-01-01'
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function rangeFor(id, custom) {
  const today = new Date()
  if (id === 'custom') return custom
  if (id === 'week') {
    const start = new Date(today)
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7))
    return { from: isoDate(start), to: isoDate(today) }
  }
  if (id === 'month') return { from: isoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: isoDate(today) }
  if (id === 'year') return { from: isoDate(new Date(today.getFullYear(), 0, 1)), to: isoDate(today) }
  if (id === 'all') return { from: ALL_TIME_FROM, to: isoDate(today) }
  return { from: isoDate(today), to: isoDate(today) }
}

// Compares with the equal-length period before the selected range.
function compare(now, before) {
  const a = Number(now || 0)
  const b = Number(before || 0)
  if (!b) return a ? { text: 'No sales in previous period', tone: 'dash-muted' } : null
  const pct = ((a - b) / b) * 100
  return { text: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs previous period`, tone: pct >= 0 ? 'up' : 'down' }
}

const qty = (value, unit) => `${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })}${unit ? ` ${unit}` : ''}`

function KpiCard({ icon: Icon, label, value, note }) {
  return <div className="stat-card dash-kpi">
    <div className="stat-icon"><Icon size={19} /></div>
    <div><small>{label}</small><strong>{value}</strong>{note && <em className={note.tone}>{note.text}</em>}</div>
  </div>
}

function Panel({ title, tag, action, children }) {
  return <div className="panel">
    <div className="panel-title"><h3>{title}</h3>{action ?? (tag && <span className="tag">{tag}</span>)}</div>
    {children}
  </div>
}

function BarChart({ items, value, label, tooltip }) {
  const max = Math.max(0, ...items.map(value))
  return <div className="dash-bars">{items.map((item, i) => {
    const v = Number(value(item))
    const h = max > 0 && v > 0 ? Math.max((v / max) * 100, 3) : 0
    return <div className="dash-bar-col" key={i} title={tooltip(item)}>
      <div className="dash-bar-track"><div className="dash-bar" style={{ height: `${h}%` }} /></div>
      <span>{label(item, i)}</span>
    </div>
  })}</div>
}

export default function Dashboard({ onNavigate }) {
  const [rangeId, setRangeId] = useState('today')
  const [custom, setCustom] = useState(() => {
    const today = isoDate(new Date())
    return { from: today, to: today }
  })
  const range = useMemo(() => rangeFor(rangeId, custom), [rangeId, custom])
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!range.from || !range.to) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetch(`/api/dashboard/summary?from=${range.from}&to=${range.to}`, { signal: controller.signal })
      .then(async r => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}))
          throw new Error(body.message || `Could not load the dashboard (${r.status})`)
        }
        return r.json()
      })
      .then(json => { setData(json); setLoading(false) })
      .catch(e => {
        if (e.name !== 'AbortError') { setError(e.message); setLoading(false) }
      })
    return () => controller.abort()
  }, [range.from, range.to])

  const k = data?.kpis
  const prev = data?.previous
  const trend = data?.trend ?? []
  const monthlyTrend = data?.trendGranularity === 'MONTH'
  const trendStep = Math.max(1, Math.ceil(trend.length / 10))
  const expenseTotal = (data?.expenseBreakdown ?? []).reduce((s, e) => s + Number(e.amount || 0), 0)
  const inventory = data?.inventory

  return <section className="content dash">
    <div className="dash-header">
      <div className="dash-range">
        {RANGES.map(r => <button key={r.id} className={rangeId === r.id ? 'active' : ''} onClick={() => setRangeId(r.id)}>{r.label}</button>)}
        {rangeId === 'custom' && <div className="dash-custom">
          <input type="date" value={custom.from} max={custom.to} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} />
          <span>to</span>
          <input type="date" value={custom.to} min={custom.from} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} />
        </div>}
      </div>
    </div>

    {error && <div className="dash-error">{error}</div>}
    {!data && loading && <div className="dash-empty">Loading dashboard…</div>}

    {data && <div className={loading ? 'dash-loading' : ''}>
      {k?.linesWithoutCost > 0 && <div className="dash-notice">
        {k.linesWithoutCost} billed line(s) have no cost snapshot (billed before cost tracking). They are excluded from COGS and gross profit.
      </div>}

      <div className="stats-row">
        <KpiCard icon={IndianRupee} label="Sales" value={money(k.sales)} note={compare(k.sales, prev.sales)} />
        <KpiCard icon={ReceiptText} label="Orders" value={k.orders} note={compare(k.orders, prev.orders)} />
        <KpiCard icon={TrendingUp} label="Gross profit" value={money(k.grossProfit)} />
        <KpiCard icon={Wallet} label="Expenses" value={money(k.expenses)} />
      </div>

      <div className="stats-row">
        <KpiCard icon={CircleDollarSign} label="Net operating profit" value={money(k.netOperatingProfit)} />
        <KpiCard icon={ReceiptText} label="Avg order value" value={money(k.averageOrderValue)} />
        <KpiCard icon={Wallet} label="Collected" value={money(k.collected)} />
        <KpiCard icon={Users} label="Customer dues (current)" value={money(k.customerDues)} />
      </div>

      <div className="dashboard-grid">
        <Panel title="Sales trend" tag={`${trend.length} ${monthlyTrend ? 'MONTHS' : 'DAYS'}`}>
          {k.orders > 0 ? <BarChart items={trend} value={d => d.sales}
            tooltip={d => `${d.date}: ${money(d.sales)} · ${d.orders} bill(s)`}
            label={(d, i) => (i % trendStep === 0 ? (monthlyTrend ? d.date.slice(0, 7) : d.date.slice(5)) : '')} />

            : <div className="dash-empty">No sales in this period.</div>}
        </Panel>
        <Panel title="Peak sales hours" tag="24H">
          <BarChart items={data.peakHours} value={h => h.sales}
            tooltip={h => `${pad(h.hour)}:00 – ${pad(h.hour + 1)}:00: ${money(h.sales)} · ${h.orders} bill(s)`}
            label={h => (h.hour % 3 === 0 ? `${pad(h.hour)}h` : '')} />
        </Panel>
      </div>

      <div className="dashboard-grid dash-block">
        <Panel title="Top selling products" tag="BY REVENUE">
          {data.topProducts.length === 0 ? <div className="dash-empty">No sales in this period.</div> : <table className="dash-table">
            <thead><tr><th>Product</th><th className="num">Quantity</th><th className="num">Revenue</th></tr></thead>
            <tbody>{data.topProducts.map((p, i) => <tr key={i}>
              <td>{p.name}</td><td className="num">{qty(p.quantity, p.unit)}</td><td className="num">{money(p.revenue)}</td>
            </tr>)}</tbody>
          </table>}
        </Panel>
        <Panel title="Product-wise profit" tag="BY PROFIT">
          {data.productProfit.length === 0 ? <div className="dash-empty">No sales in this period.</div> : <table className="dash-table">
            <thead><tr><th>Product</th><th className="num">Revenue</th><th className="num">Gross profit</th></tr></thead>
            <tbody>{data.productProfit.map((p, i) => <tr key={i}>
              <td>{p.name}</td><td className="num">{money(p.revenue)}</td>
              <td className="num">{p.costKnown ? money(p.grossProfit) : <span className="dash-muted">Cost unknown</span>}</td>
            </tr>)}</tbody>
          </table>}
        </Panel>
      </div>

      <div className="dashboard-grid dash-block">
        <Panel title="Inventory alerts" action={<button className="text-btn" onClick={() => onNavigate?.('Inventory')}>Open</button>}>
          <div className="dash-list-row"><span>Active products</span><b>{inventory.activeProducts}</b></div>
          <div className="dash-list-row"><span>Out of stock</span><b className="dash-alert">{inventory.outOfStockCount}</b></div>
          <div className="dash-list-row"><span>Low stock</span><b>{inventory.lowStockCount}</b></div>
          <div className="dash-list-row"><span>Inventory valuation</span><b>{money(inventory.valuation)}</b></div>
          {inventory.alerts.length > 0 && <table className="dash-table">
            <thead><tr><th>Product</th><th className="num">Stock</th><th className="num">Minimum</th><th>Status</th></tr></thead>
            <tbody>{inventory.alerts.map((a, i) => <tr key={i}>
              <td>{a.name}</td><td className="num">{qty(a.availableStock, a.unit)}</td><td className="num">{qty(a.minimumStock, a.unit)}</td>
              <td className={a.status === 'OUT_OF_STOCK' ? 'dash-alert' : ''}>{a.status === 'OUT_OF_STOCK' ? 'Out of stock' : 'Low stock'}</td>
            </tr>)}</tbody>
          </table>}
        </Panel>
        <Panel title="Payment collections" tag="BY MODE">
          {data.collections.length === 0 ? <div className="dash-empty">No payments in this period.</div>
            : data.collections.map((c, i) => <div className="dash-list-row" key={i}><span>{c.name}</span><b>{money(c.amount)}</b></div>)}
        </Panel>
      </div>

      <div className="dashboard-grid dash-block">
        <Panel title="Expense breakdown" tag={money(expenseTotal)}>
          {data.expenseBreakdown.length === 0 ? <div className="dash-empty">No expenses in this period.</div>
            : data.expenseBreakdown.map((e, i) => <div className="dash-list-row dash-share" key={i}>
              <div><span>{e.name}</span><div className="dash-hbar"><i style={{ width: `${expenseTotal ? (Number(e.amount) / expenseTotal) * 100 : 0}%` }} /></div></div>
              <b>{money(e.amount)}</b>
            </div>)}
        </Panel>
        <Panel title="Customer dues" action={<button className="text-btn" onClick={() => onNavigate?.('Customers')}>Open</button>}>
          {data.customerDues.length === 0 ? <div className="dash-empty">No outstanding customer balances.</div> : <table className="dash-table">
            <thead><tr><th>Customer</th><th>Phone</th><th className="num">Balance</th></tr></thead>
            <tbody>{data.customerDues.map(d => <tr key={d.customerId}>
              <td>{d.name}</td><td>{d.phone || '—'}</td><td className="num">{money(d.balance)}</td>
            </tr>)}</tbody>
          </table>}
        </Panel>
      </div>

      <div className="dash-block">
        <Panel title="Recent invoices" tag="LATEST 10">
          {data.recentInvoices.length === 0 ? <div className="dash-empty">No invoices in this period.</div> : <table className="dash-table">
            <thead><tr><th>Invoice</th><th>Customer</th><th>Time</th><th className="num">Amount</th></tr></thead>
            <tbody>{data.recentInvoices.map(r => <tr key={r.invoiceNumber}>
              <td>{r.invoiceNumber}</td><td>{r.customerName || 'Walk-in'}</td>
              <td>{r.createdAt ? new Date(r.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
              <td className="num">{money(r.amount)}</td>
            </tr>)}</tbody>
          </table>}
        </Panel>
      </div>

      <p className="dash-footnote">Not tracked yet: supplier dues and employee-wise sales. Customer dues show the current balance, not the selected period.</p>
    </div>}
  </section>
}
