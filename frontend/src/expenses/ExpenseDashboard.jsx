import { formatDate, formatRupee, sumAmount } from './expenseUtils'

export default function ExpenseDashboard({ summary, breakdown, expenses, onNavigate }) {
  const breakdownTotal = sumAmount(breakdown)
  const recent = [...expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
  const stats = [
    ['Total expenses this month', formatRupee(summary.monthTotal), ''],
    ["Today's expenses", formatRupee(summary.todayTotal), ''],
    ['Pending payments', formatRupee(summary.pendingPayments), ''],
    ['Number of transactions', summary.transactionCount, ''],
  ]

  return <>
    <div className="stats-row">
      {stats.map(([label, value, note]) => <div key={label} className="stat-card">
        <p>{label}</p>
        <h3>{value}</h3>
        {note && <small className="muted-text">{note}</small>}
      </div>)}
    </div>

    <div className="expense-two-col">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Expense breakdown</h3>
            <p>Share of each category this month</p>
          </div>
        </div>
        <div className="breakdown-list">
          {breakdown.map(item => {
            const percent = breakdownTotal ? Math.round((item.amount / breakdownTotal) * 100) : 0
            return <div key={item.category} className="breakdown-row">
              <div><span>{item.category}</span><strong>{formatRupee(item.amount)}</strong></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${percent}%` }} /></div>
            </div>
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Recent expenses</h3>
            <p>Latest entries</p>
          </div>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('history')}>View all</button>
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Category</th><th>Amount</th></tr></thead>
            <tbody>
              {recent.map(expense => <tr key={expense.id}>
                <td>{formatDate(expense.date)}</td>
                <td>{expense.category}</td>
                <td><strong>{formatRupee(expense.amount)}</strong></td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </>
}
