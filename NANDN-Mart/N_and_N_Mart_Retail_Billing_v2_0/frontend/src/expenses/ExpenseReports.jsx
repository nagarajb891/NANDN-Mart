import { useState } from 'react'
import { formatRupee, groupTotals, monthKey, sumAmount, weekStart } from './expenseUtils'

const reportTabs = [
  ['daily', 'Daily'],
  ['weekly', 'Weekly'],
  ['monthly', 'Monthly'],
  ['category', 'Category'],
  ['payment', 'Payment method'],
  ['employee', 'Employee'],
  ['pending', 'Pending payments'],
  ['yearly', 'Yearly'],
]

function GroupTable({ title, keyLabel, rows }) {
  const max = Math.max(0, ...rows.map(row => row.total))
  return <div className="table-wrapper">
    <table className="data-table">
      <thead><tr><th>{keyLabel}</th><th>Entries</th><th>Total</th><th>Share</th></tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan="4">No data for {title.toLowerCase()}.</td></tr>}
        {rows.map(row => <tr key={row.key}>
          <td>{row.key}</td>
          <td>{row.count}</td>
          <td>{formatRupee(row.total)}</td>
          <td><div className="bar-track"><div className="bar-fill" style={{ width: `${max ? (row.total / max) * 100 : 0}%` }} /></div></td>
        </tr>)}
      </tbody>
    </table>
  </div>
}

export default function ExpenseReports({ expenses, summary, monthlyTrend, yearlyComparison, currentMonth }) {
  const [active, setActive] = useState('daily')
  const monthExpenses = expenses.filter(e => monthKey(e.date) === currentMonth)
  const byTotalDesc = (a, b) => b.total - a.total

  const reportRows = {
    daily: groupTotals(monthExpenses, e => e.date).sort((a, b) => b.key.localeCompare(a.key)),
    weekly: groupTotals(monthExpenses, e => `Week of ${weekStart(e.date)}`).sort((a, b) => b.key.localeCompare(a.key)),
    category: groupTotals(monthExpenses, e => e.category).sort(byTotalDesc),
    payment: groupTotals(monthExpenses, e => e.method).sort(byTotalDesc),
    employee: groupTotals(monthExpenses, e => e.recordedBy).sort(byTotalDesc),
    pending: groupTotals(expenses.filter(e => e.status !== 'Paid'), e => e.status).sort(byTotalDesc),
  }
  const maxMonth = Math.max(1, ...monthlyTrend.map(item => item.amount))
  const maxYear = Math.max(1, ...yearlyComparison.map(item => item.total))
  const pendingTotal = sumAmount(expenses.filter(e => e.status !== 'Paid'))

  return <>
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Monthly expense report</h3>
          <p>Monthly expense totals in rupees</p>
        </div>
        <div className="report-headline">
          <strong>{formatRupee(summary.monthTotal)}</strong>
          <small className="muted-text">Total recorded expenses</small>

        </div>
      </div>
      <div className="bar-chart" role="img" aria-label="Monthly expenses chart">
        {monthlyTrend.map(item => <div key={item.month} className="bar-col">
          <span className="bar-value">{formatRupee(item.amount)}</span>
          <div className="bar-fill-vertical" style={{ height: `${(item.amount / maxMonth) * 100}%` }} />
          <small>{item.month}</small>
        </div>)}
      </div>
    </section>

    <section className="panel">
      <div className="report-tabs" role="tablist">
        {reportTabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={active === key} className={`expense-tab ${active === key ? 'active' : ''}`} onClick={() => setActive(key)}>{label}</button>)}
      </div>

      {active === 'yearly' && <div className="bar-chart" aria-label="Yearly comparison">
        {yearlyComparison.map(item => <div key={item.year} className="bar-col">
          <span className="bar-value">{formatRupee(item.total)}</span>
          <div className="bar-fill-vertical" style={{ height: `${(item.total / maxYear) * 100}%` }} />
          <small>{item.year}</small>
        </div>)}
      </div>}

      {active === 'monthly' && <p className="muted-text">Monthly totals are shown in the chart above.</p>}
      {['daily', 'weekly', 'category', 'payment', 'employee', 'pending'].includes(active) && <>
        {active === 'pending' && <p className="muted-text">Total pending or partial: {formatRupee(pendingTotal)} (all dates)</p>}
        {active !== 'pending' && <p className="muted-text">Current month only</p>}
        <GroupTable title={reportTabs.find(([k]) => k === active)[1]} keyLabel={active === 'pending' ? 'Status' : reportTabs.find(([k]) => k === active)[1]} rows={reportRows[active]} />
      </>}
    </section>
  </>
}
