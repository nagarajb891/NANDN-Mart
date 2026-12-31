import { useEffect, useMemo, useState } from 'react'
import { Eye, Pencil, Trash2, X, Lock } from 'lucide-react'
import { formatDate, formatRupee, sumAmount } from './expenseUtils'
import { getExpenseHistory } from './expenseApi'

const emptyFilters = { search: '', from: '', to: '', category: '', method: '' }

export default function ExpenseHistory({ expenses, categories, paymentMethods, isOwner, onEdit, onDelete }) {
  const [filters, setFilters] = useState(emptyFilters)
  const [viewing, setViewing] = useState(null)
  const [auditEntries, setAuditEntries] = useState([])
  const [auditError, setAuditError] = useState('')

  useEffect(() => {
    if (!viewing) return
    let cancelled = false
    setAuditEntries([])
    setAuditError('')
    getExpenseHistory(viewing.id)
      .then(entries => { if (!cancelled) setAuditEntries(entries) })
      .catch(err => { if (!cancelled) setAuditError(err.message) })
    return () => { cancelled = true }
  }, [viewing])

  const rows = useMemo(() => {
    const term = filters.search.trim().toLowerCase()
    return expenses
      .filter(e => !term || `${e.description} ${e.paidTo} ${e.category}`.toLowerCase().includes(term))
      .filter(e => !filters.from || e.date >= filters.from)
      .filter(e => !filters.to || e.date <= filters.to)
      .filter(e => !filters.category || e.category === filters.category)
      .filter(e => !filters.method || e.method === filters.method)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [expenses, filters])

  function updateFilter(field, value) {
    setFilters(current => ({ ...current, [field]: value }))
  }

  return <>
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Expense history</h3>
          <p>Search, filter, view and verify previous transactions</p>
        </div>
      </div>
      <div className="filter-bar">
        <input placeholder="Search by expense name" aria-label="Search expenses" value={filters.search} onChange={e => updateFilter('search', e.target.value)} />
        <input type="date" aria-label="From date" value={filters.from} onChange={e => updateFilter('from', e.target.value)} />
        <input type="date" aria-label="To date" value={filters.to} onChange={e => updateFilter('to', e.target.value)} />
        <select aria-label="Filter by category" value={filters.category} onChange={e => updateFilter('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
        <select aria-label="Filter by payment method" value={filters.method} onChange={e => updateFilter('method', e.target.value)}>
          <option value="">All methods</option>
          {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Expense</th><th>Category</th><th>Method</th><th>Status</th><th>Amount</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan="7">No expenses match these filters.</td></tr>}
            {rows.map(expense => <tr key={expense.id}>
              <td>{formatDate(expense.date)}</td>
              <td><strong>{expense.description}</strong><br /><small className="muted-text">{expense.paidTo}</small></td>
              <td>{expense.category}</td>
              <td>{expense.method}</td>
              <td><span className={`status-pill status-${expense.status.toLowerCase()}`}>{expense.status}</span></td>
              <td><strong>{formatRupee(expense.amount)}</strong></td>
              <td>
                <button type="button" className="icon-action" title="View details" aria-label="View details" onClick={() => setViewing(expense)}><Eye size={16} /></button>
                <button type="button" className="icon-action" title="Edit expense" aria-label="Edit expense" onClick={() => onEdit(expense)}><Pencil size={16} /></button>
                <button type="button" className="icon-action" disabled={!isOwner} title={isOwner ? 'Delete expense' : 'Owner permission required to delete'} aria-label="Delete expense" onClick={() => onDelete(expense)}>
                  {isOwner ? <Trash2 size={16} /> : <Lock size={16} />}
                </button>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="expense-table-footer">Showing {rows.length} expense(s) · Total {formatRupee(sumAmount(rows))}</p>
    </section>

    {viewing && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Expense details">
      <div className="modal">
        <div className="modal-head">
          <div>
            <h2>{viewing.description}</h2>
            <p className="muted-text">{viewing.category} · {viewing.method}</p>
          </div>
          <button type="button" className="close-btn" aria-label="Close" onClick={() => setViewing(null)}><X size={18} /></button>
        </div>
        <dl className="detail-grid">
          <dt>Date</dt><dd>{formatDate(viewing.date)}</dd>
          <dt>Amount</dt><dd>{formatRupee(viewing.amount)}</dd>
          <dt>Paid to</dt><dd>{viewing.paidTo || '-'}</dd>
          <dt>Payment status</dt><dd>{viewing.status}</dd>
          <dt>Recorded by</dt><dd>{viewing.recordedBy || '-'}</dd>
          <dt>Bill / receipt</dt><dd>{viewing.billName || 'Not attached'}</dd>
        </dl>
        <h3>Audit trail</h3>
        {auditError && <p className="error-message">{auditError}</p>}
        <ul className="audit-list">
          {auditEntries.map(entry => <li key={entry.id}>
            <strong>{entry.action}</strong> by {entry.username} · {entry.details} <span className="muted-text">({formatDate(entry.occurredAt?.slice(0, 10))})</span>
          </li>)}
          {!auditError && auditEntries.length === 0 && <li className="muted-text">No history yet.</li>}
        </ul>
      </div>
    </div>}
  </>
}
