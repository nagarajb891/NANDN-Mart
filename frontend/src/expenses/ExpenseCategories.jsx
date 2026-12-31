import { useState } from 'react'
import { Plus } from 'lucide-react'
import { formatRupee, monthKey, sumAmount } from './expenseUtils'

export default function ExpenseCategories({ categories, expenses, currentMonth, isOwner, onAdd }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const monthExpenses = expenses.filter(e => monthKey(e.date) === currentMonth)

  async function handleSubmit(event) {
    event.preventDefault()
    const message = await onAdd(name)
    setError(message)
    if (!message) setName('')
  }

  return <div className="expense-two-col">
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Expense categories</h3>
          <p>Usage for the current month</p>
        </div>
      </div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead><tr><th>Category</th><th>Entries</th><th>Total this month</th></tr></thead>
          <tbody>
            {categories.map(category => {
              const items = monthExpenses.filter(e => e.category === category.name)
              return <tr key={category.id}>
                <td><strong>{category.name}</strong></td>
                <td>{items.length}</td>
                <td>{formatRupee(sumAmount(items))}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
    </section>

    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Add custom category</h3>
          <p>{isOwner ? 'Owners can add categories for their shop.' : 'Only the owner can add categories.'}</p>
        </div>
      </div>
      {isOwner && <form className="expense-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="category-name">Category name</label>
          <input id="category-name" value={name} onChange={e => setName(e.target.value)} />
        </div>
        {error && <p className="error-message">{error}</p>}
        <div className="expense-form-actions">
          <button type="submit" className="primary-btn"><Plus size={16} /> Add category</button>
        </div>
      </form>}
    </section>
  </div>
}
