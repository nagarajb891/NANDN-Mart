import { Bell, RefreshCw } from 'lucide-react'
import { daysBetween, formatDate, formatRupee, monthKey, sumAmount } from './expenseUtils'

export default function RecurringExpenses({ recurring, expenses, currentMonth, asOfDate, isOwner, onGenerateDrafts, onMarkPaid }) {
  const dueSoon = recurring.filter(item => {
    const days = daysBetween(asOfDate, item.nextDueDate)
    return item.lastPaidMonth !== currentMonth && days >= 0 && days <= 7
  })

  return <>
    {dueSoon.length > 0 && <div className="reminder-banner" role="status">
      <Bell size={18} /> {dueSoon.length} recurring payment(s) due within 7 days: {dueSoon.map(item => item.name).join(', ')}
    </div>}

    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Recurring expenses</h3>
          <p>Expenses that happen every month, tracked against the expected amount</p>
        </div>
        {isOwner && <button type="button" className="primary-btn" onClick={onGenerateDrafts}><RefreshCw size={16} /> Generate monthly drafts</button>}
      </div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Expense</th><th>Frequency</th><th>Expected</th><th>Actual this month</th><th>Next due</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {recurring.map(item => {
              const paid = item.lastPaidMonth === currentMonth
              const actual = sumAmount(expenses.filter(e => e.category === item.category && monthKey(e.date) === currentMonth))
              return <tr key={item.id}>
                <td><strong>{item.name}</strong><br /><small className="muted-text">{item.category}</small></td>
                <td>{item.frequency}</td>
                <td>{item.expectedAmount == null ? 'Variable' : formatRupee(item.expectedAmount)}</td>
                <td>{formatRupee(actual)}{item.expectedAmount != null && actual !== item.expectedAmount && <small className="muted-text"> ({actual > item.expectedAmount ? '+' : '-'}{formatRupee(Math.abs(actual - item.expectedAmount))})</small>}</td>
                <td>{formatDate(item.nextDueDate)}</td>
                <td><span className={`status-pill ${paid ? 'status-paid' : 'status-due'}`}>{paid ? 'Paid' : 'Due'}</span></td>
                <td>
                  {isOwner && !paid && <button type="button" className="secondary-btn" onClick={() => onMarkPaid(item)}>Mark as paid</button>}
                </td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
      <p className="expense-table-footer">Draft entries are created as Pending so they can be reviewed and paid later.</p>
    </section>
  </>
}
