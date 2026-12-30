import { useCallback, useEffect, useState } from 'react'
import ExpenseDashboard from './ExpenseDashboard'
import AddExpense from './AddExpense'
import ExpenseHistory from './ExpenseHistory'
import ExpenseCategories from './ExpenseCategories'
import RecurringExpenses from './RecurringExpenses'
import ExpenseReports from './ExpenseReports'
import { monthKey } from './expenseUtils'
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  RECURRING_PAYMENT_METHOD,
  createCategory,
  createExpense,
  deleteExpense as deleteExpenseRequest,
  expenseBody,
  listAllExpenses,
  listCategories,
  listRecurring,
  loadDashboard,
  markPaidMonths,
  recordRecurringPayment,
  updateExpense,
  uploadReceipt,
} from './expenseApi'
import { useAuth } from '../auth'
import './Expenses.css'

const tabs = [
  ['dashboard', 'Dashboard'],
  ['add', 'Add expense'],
  ['history', 'History'],
  ['categories', 'Categories & recurring'],
  ['reports', 'Reports'],
]

function todayIso() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// All data comes from the expenses API. Every change is saved and then the data is reloaded.
export default function Expenses() {
  const { user } = useAuth()
  const [tab, setTab] = useState('dashboard')
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [editingExpense, setEditingExpense] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const today = todayIso()
  const currentMonth = monthKey(today)
  const isOwner = user?.role === 'OWNER'
  const recordedBy = user?.displayName || user?.username || ''

  const refresh = useCallback(async () => {
    const [expenses, categories, recurring, dashboard] = await Promise.all([
      listAllExpenses(),
      listCategories(),
      listRecurring(),
      loadDashboard(today),
    ])
    setData({
      expenses,
      categories,
      recurring: markPaidMonths(recurring, expenses, currentMonth),
      ...dashboard,
    })
  }, [today, currentMonth])

  useEffect(() => {
    refresh().catch(err => setLoadError(err.message))
  }, [refresh])

  // Runs a change and reloads. Returns an error message, or '' on success.
  async function run(action, successText) {
    setError('')
    setMessage('')
    try {
      await action()
      await refresh()
      if (successText) setMessage(successText)
      return ''
    } catch (err) {
      setError(err.message)
      return err.message
    }
  }

  async function saveExpense(form) {
    const category = data.categories.find(c => c.name === form.category)
    if (!category) {
      setError('Select a valid expense category.')
      return
    }
    const body = expenseBody(form, category.id)
    const failed = await run(async () => {
      const saved = editingExpense ? await updateExpense(editingExpense.id, body) : await createExpense(body)
      if (form.receipt) await uploadReceipt(saved.id, form.receipt)
    }, editingExpense ? 'Expense updated.' : 'Expense saved.')
    if (failed) return
    setEditingExpense(null)
    setTab('history')
  }

  function deleteExpense(expense) {
    if (!isOwner) return
    if (!window.confirm(`Delete "${expense.description}" (₹${expense.amount})?`)) return
    run(() => deleteExpenseRequest(expense.id), 'Expense deleted.')
  }

  function editExpense(expense) {
    setEditingExpense(expense)
    setTab('add')
  }

  // Returns an error message, or '' when the category was added.
  async function addCategory(name) {
    const trimmed = name.trim()
    if (!trimmed) return 'Enter a category name.'
    return run(() => createCategory(trimmed), `Category "${trimmed}" added.`)
  }

  async function generateDrafts() {
    const existing = new Set(data.expenses.filter(e => monthKey(e.date) === currentMonth && e.recurringId).map(e => e.recurringId))
    const toCreate = data.recurring.filter(item => !existing.has(item.id) && item.expectedAmount != null)
    const skippedVariable = data.recurring.filter(item => item.expectedAmount == null && !existing.has(item.id)).length
    const skippedNote = skippedVariable ? ` ${skippedVariable} variable item(s) need an amount from Add expense.` : ''
    if (!toCreate.length) {
      setMessage(`0 draft(s) created as Pending.${skippedNote}`)
      return
    }
    await run(async () => {
      for (const item of toCreate) {
        await recordRecurringPayment(item.id, {
          paidOn: today,
          amount: item.expectedAmount,
          paymentMethod: RECURRING_PAYMENT_METHOD,
          paymentStatus: 'PENDING',
        })
      }
    }, `${toCreate.length} draft(s) created as Pending.${skippedNote}`)
  }

  async function markRecurringPaid(item) {
    if (!isOwner) return
    if (item.expectedAmount == null) {
      setMessage(`${item.name} has a variable amount. Add the actual expense from Add expense instead.`)
      return
    }
    const draft = data.expenses.find(e => e.recurringId === item.id && monthKey(e.date) === currentMonth)
    await run(async () => {
      if (draft) {
        await updateExpense(draft.id, expenseBody({ ...draft, status: 'Paid' }, draft.categoryId))
      } else {
        await recordRecurringPayment(item.id, {
          paidOn: today,
          amount: item.expectedAmount,
          paymentMethod: RECURRING_PAYMENT_METHOD,
          paymentStatus: 'PAID',
        })
      }
    }, `${item.name} marked as paid.`)
  }

  if (loadError) return <section className="expenses-page content page-container">
    <p className="error-message" role="alert">Could not load expenses: {loadError}</p>
  </section>

  if (!data) return <section className="expenses-page content page-container">
    <p className="muted-text">Loading expenses…</p>
  </section>

  const { summary, breakdown, monthlyTrend, yearlyComparison, expenses, categories, recurring } = data

  return <section className="expenses-page content page-container">
    <nav className="expense-tabs" aria-label="Expense sections">
      {tabs.map(([key, label]) => <button key={key} type="button" className={`expense-tab ${tab === key ? 'active' : ''}`} onClick={() => { setTab(key); setMessage(''); setError(''); if (key !== 'add') setEditingExpense(null) }}>{label}</button>)}
    </nav>

    {message && <p className="success-message" role="status">{message}</p>}
    {error && <p className="error-message" role="alert">{error}</p>}

    {tab === 'dashboard' && <ExpenseDashboard summary={summary} breakdown={breakdown} expenses={expenses} onNavigate={setTab} />}
    {tab === 'add' && <AddExpense key={editingExpense?.id ?? 'new'} categories={categories} paymentMethods={PAYMENT_METHODS} paymentStatuses={PAYMENT_STATUSES} asOfDate={today} recordedBy={recordedBy} initialExpense={editingExpense} onSave={saveExpense} onCancel={() => { setEditingExpense(null); setTab('history') }} />}
    {tab === 'history' && <ExpenseHistory expenses={expenses} categories={categories} paymentMethods={PAYMENT_METHODS} isOwner={isOwner} onEdit={editExpense} onDelete={deleteExpense} />}
    {tab === 'categories' && <>
      <ExpenseCategories categories={categories} expenses={expenses} currentMonth={currentMonth} isOwner={isOwner} onAdd={addCategory} />
      <RecurringExpenses recurring={recurring} expenses={expenses} currentMonth={currentMonth} asOfDate={summary.asOfDate} isOwner={isOwner} onGenerateDrafts={generateDrafts} onMarkPaid={markRecurringPaid} />
    </>}
    {tab === 'reports' && <ExpenseReports expenses={expenses} summary={summary} monthlyTrend={monthlyTrend} yearlyComparison={yearlyComparison} currentMonth={currentMonth} />}
  </section>
}
