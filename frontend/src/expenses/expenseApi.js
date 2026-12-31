import { monthKey } from './expenseUtils'

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank', 'Credit']
export const PAYMENT_STATUSES = ['Paid', 'Pending', 'Partial']

// The backend stores recurring expenses without a default payment method.
export const RECURRING_PAYMENT_METHOD = 'BANK'

const PAGE_SIZE = 100

const METHOD_LABELS = { CASH: 'Cash', UPI: 'UPI', BANK: 'Bank', CREDIT: 'Credit' }
const STATUS_LABELS = { PAID: 'Paid', PENDING: 'Pending', PARTIAL: 'Partial' }

async function request(path, options = {}) {
  const isJson = options.body !== undefined && !(options.body instanceof FormData)
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: isJson ? { 'Content-Type': 'application/json', ...options.headers } : options.headers,
    body: isJson ? JSON.stringify(options.body) : options.body,
  })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!response.ok) throw new Error(data?.message || `Request failed (${response.status}).`)
  return data
}

function toExpense(item) {
  return {
    id: item.id,
    date: item.expenseDate,
    categoryId: item.categoryId,
    category: item.categoryName,
    description: item.description || '',
    paidTo: item.paidTo || '',
    amount: Number(item.amount),
    method: METHOD_LABELS[item.paymentMethod] || item.paymentMethod,
    status: STATUS_LABELS[item.paymentStatus] || item.paymentStatus,
    recordedBy: item.recordedBy,
    recurringId: item.recurringExpenseId,
    billName: item.hasReceipt ? 'Receipt on file' : null,
  }
}

function toRecurring(item) {
  return {
    id: item.id,
    name: item.name,
    categoryId: item.categoryId,
    category: item.categoryName,
    frequency: 'Monthly',
    expectedAmount: item.expectedAmount == null ? null : Number(item.expectedAmount),
    nextDueDate: item.nextDueDate,
  }
}

// Form values use the labels shown in the UI (e.g. "Bank"); the API expects enum names (e.g. "BANK").
export function expenseBody(form, categoryId) {
  return {
    expenseDate: form.date,
    categoryId,
    amount: Number(form.amount),
    paidTo: form.paidTo?.trim() || null,
    paymentMethod: form.method.toUpperCase(),
    paymentStatus: form.status.toUpperCase(),
    description: form.description?.trim() || null,
  }
}

export async function listAllExpenses() {
  const expenses = []
  let page = 0
  let totalPages = 1
  while (page < totalPages) {
    const result = await request(`/expenses?page=${page}&size=${PAGE_SIZE}`)
    expenses.push(...result.content.map(toExpense))
    totalPages = result.totalPages
    page += 1
  }
  return expenses
}

export async function listCategories() {
  const categories = await request('/expense-categories')
  return categories.filter(c => c.active).map(c => ({ id: c.id, name: c.name }))
}

export async function listRecurring() {
  const items = await request('/recurring-expenses')
  return items.map(toRecurring)
}

// Builds the data for the dashboard and reports from the summary and yearly endpoints.
export async function loadDashboard(today) {
  const year = Number(today.slice(0, 4))
  const [summary, thisYear, lastYear] = await Promise.all([
    request('/expenses/summary'),
    request(`/expenses/yearly?year=${year}`),
    request(`/expenses/yearly?year=${year - 1}`),
  ])
  const sumYear = months => months.reduce((total, m) => total + Number(m.total), 0)
  return {
    summary: {
      asOfDate: today,
      monthTotal: Number(summary.monthTotal),
      todayTotal: Number(summary.todayTotal),
      pendingPayments: Number(summary.pendingTotal),
      transactionCount: summary.transactionCount,
    },
    breakdown: summary.byCategory.map(c => ({ category: c.categoryName, amount: Number(c.total) })),
    monthlyTrend: thisYear.map(m => ({ month: m.name, amount: Number(m.total) })),
    yearlyComparison: [
      { year: String(year - 1), total: sumYear(lastYear) },
      { year: String(year), total: sumYear(thisYear) },
    ],
  }
}

// Recurring items count as paid for a month only when a PAID expense exists for it.
export function markPaidMonths(recurring, expenses, month) {
  const paid = new Set(expenses
    .filter(e => e.recurringId && e.status === 'Paid' && monthKey(e.date) === month)
    .map(e => e.recurringId))
  return recurring.map(item => ({ ...item, lastPaidMonth: paid.has(item.id) ? month : null }))
}

export function createExpense(body) {
  return request('/expenses', { method: 'POST', body })
}

export function updateExpense(id, body) {
  return request(`/expenses/${id}`, { method: 'PUT', body })
}

export function deleteExpense(id) {
  return request(`/expenses/${id}`, { method: 'DELETE' })
}

export function uploadReceipt(id, file) {
  const form = new FormData()
  form.append('file', file)
  return request(`/expenses/${id}/receipt`, { method: 'POST', body: form })
}

export function getExpenseHistory(id) {
  return request(`/expenses/${id}/history`)
}

export function createCategory(name) {
  return request('/expense-categories', { method: 'POST', body: { name } })
}

export function recordRecurringPayment(id, body) {
  return request(`/recurring-expenses/${id}/payments`, { method: 'POST', body })
}
