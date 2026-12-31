import { useState } from 'react'
import { Eye, Check } from 'lucide-react'
import { formatDate, formatRupee } from './expenseUtils'

export default function AddExpense({ categories, paymentMethods, paymentStatuses, asOfDate, recordedBy, initialExpense, onSave, onCancel }) {
  const isEditing = Boolean(initialExpense)
  const [form, setForm] = useState(() => initialExpense
    ? { ...initialExpense, amount: String(initialExpense.amount), billName: initialExpense.billName || '' }
    : { date: asOfDate, category: '', amount: '', paidTo: '', method: paymentMethods[0], status: paymentStatuses[0], description: '', billName: '' })
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }))
    setPreview(null)
  }

  function validate() {
    if (!form.date) return 'Expense date is required.'
    if (!form.category) return 'Select an expense category.'
    if (!(Number(form.amount) > 0)) return 'Enter an amount greater than zero.'
    if (!form.description.trim()) return 'Add a short description.'
    return ''
  }

  function handlePreview() {
    const message = validate()
    setError(message)
    setPreview(message ? null : form)
  }

  function handleSave(event) {
    event.preventDefault()
    const message = validate()
    setError(message)
    if (message) return
    onSave({ ...form, description: form.description.trim(), paidTo: form.paidTo.trim(), amount: Number(form.amount), recordedBy: initialExpense?.recordedBy || recordedBy })
  }

  return <section className="panel">
    <div className="panel-header">
      <div>
        <h3>{isEditing ? 'Edit expense' : 'Add new expense'}</h3>
        <p>Record an expense in 20–30 seconds.</p>
      </div>
      {isEditing && <button type="button" className="secondary-btn" onClick={onCancel}>Cancel edit</button>}
    </div>

    <form className="expense-form" onSubmit={handleSave}>
      <div className="expense-form-grid">
        <div className="form-group">
          <label htmlFor="expense-date">Expense date</label>
          <input id="expense-date" type="date" value={form.date} onChange={e => update('date', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="expense-category">Expense category</label>
          <select id="expense-category" value={form.category} onChange={e => update('category', e.target.value)}>
            <option value="">Select category</option>
            {categories.map(category => <option key={category.id} value={category.name}>{category.name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="expense-amount">Amount (₹)</label>
          <input id="expense-amount" type="number" min="0" step="0.01" value={form.amount} onChange={e => update('amount', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="expense-paid-to">Paid to</label>
          <input id="expense-paid-to" value={form.paidTo} onChange={e => update('paidTo', e.target.value)} />
        </div>

        <fieldset className="form-group expense-choice">
          <legend>Payment method</legend>
          <div className="choice-row">
            {paymentMethods.map(method => <label key={method}>
              <input type="radio" name="expense-method" value={method} checked={form.method === method} onChange={() => update('method', method)} /> {method}
            </label>)}
          </div>
        </fieldset>
        <fieldset className="form-group expense-choice">
          <legend>Payment status</legend>
          <div className="choice-row">
            {paymentStatuses.map(status => <label key={status}>
              <input type="radio" name="expense-status" value={status} checked={form.status === status} onChange={() => update('status', status)} /> {status}
            </label>)}
          </div>
        </fieldset>

        <div className="form-group expense-wide">
          <label htmlFor="expense-description">Description</label>
          <input id="expense-description" value={form.description} onChange={e => update('description', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="expense-bill">Bill / receipt <span className="muted-text">(optional)</span></label>
          <input id="expense-bill" type="file" accept="image/*,application/pdf" onChange={e => { const file = e.target.files[0] || null; update('receipt', file); update('billName', file?.name || '') }} />
          {form.billName && <small className="muted-text">Attached: {form.billName}</small>}
        </div>
        <div className="form-group">
          <label htmlFor="expense-recorded-by">Recorded by</label>
          <input id="expense-recorded-by" value={initialExpense?.recordedBy || recordedBy} disabled />
        </div>
      </div>

      {error && <p className="error-message">{error}</p>}

      <div className="expense-form-actions">
        <button type="button" className="secondary-btn" onClick={handlePreview}><Eye size={16} /> Preview expense record</button>
        <button type="submit" className="primary-btn"><Check size={16} /> {isEditing ? 'Update expense' : 'Save expense'}</button>
      </div>
    </form>

    {preview && <div className="preview-card">
      <h4>Preview expense record</h4>
      <p className="muted-text">Interactive design prototype. This preview does not save the expense.</p>
      <dl>
        <dt>Date</dt><dd>{formatDate(preview.date)}</dd>
        <dt>Category</dt><dd>{preview.category}</dd>
        <dt>Amount</dt><dd>{formatRupee(preview.amount)}</dd>
        <dt>Paid to</dt><dd>{preview.paidTo || '-'}</dd>
        <dt>Payment method</dt><dd>{preview.method}</dd>
        <dt>Payment status</dt><dd>{preview.status}</dd>
        <dt>Description</dt><dd>{preview.description}</dd>
        <dt>Bill / receipt</dt><dd>{preview.billName || 'Not attached'}</dd>
        <dt>Recorded by</dt><dd>{initialExpense?.recordedBy || recordedBy}</dd>
      </dl>
    </div>}
  </section>
}
