import './Billing.css'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react'
import Field from '../components/Field'
import { money } from '../services/format'

const paymentModes = ['CASH', 'UPI', 'CARD', 'BANK', 'OTHER']
const WALK_IN_NAME = 'Walk-in customer'
const WALK_IN_PHONE = '0000000000'
const DRAFT_SESSION_STORAGE_KEY = 'nnmart.billing.session.v1'
const DRAFT_SESSIONS_INDEX_KEY = 'nnmart.billing.draft.sessions.v1'
const draftStorageKey = sessionId => `nnmart.billing.draft.v1.${sessionId}`

function localDraftSessionIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_SESSIONS_INDEX_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string' && id.length > 0) : []
  } catch { return [] }
}

function createBillingSessionId() {
  return globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const value = Math.random() * 16 | 0
    return (c === 'x' ? value : (value & 3 | 8)).toString(16)
  })
}

function getBillingSessionId() {
  let sessionId = sessionStorage.getItem(DRAFT_SESSION_STORAGE_KEY)
  const navigationType = performance.getEntriesByType('navigation')[0]?.type
  // Browsers copy sessionStorage into a newly opened tab; rotate on a fresh navigation
  // so that parallel billing tabs never silently write to the same draft.
  if (sessionId && navigationType === 'navigate') {
    sessionStorage.removeItem(DRAFT_SESSION_STORAGE_KEY)
    sessionId = null
  }
  if (!sessionId) {
    sessionId = createBillingSessionId()
    sessionStorage.setItem(DRAFT_SESSION_STORAGE_KEY, sessionId)
    return sessionId
  }
  if (!sessionId) {
    const recoverable = localDraftSessionIds().flatMap(id => {
      const draft = readLocalDraft(id)
      return draft && ['DRAFT', 'STOCK_ISSUE', 'READY'].includes(draft.status) ? [{ id, draft }] : []
    }).sort((a, b) => String(b.draft.savedAt || '').localeCompare(String(a.draft.savedAt || '')))
    if (recoverable.length === 1 && window.confirm(`An unfinished order for ${recoverable[0].draft.customerName || (recoverable[0].draft.isWalkIn ? WALK_IN_NAME : 'a customer')} was recovered. Resume it?`)) {
      sessionId = recoverable[0].id
    } else if (recoverable.length > 1) {
      const choices = recoverable.map((item, index) => `${index + 1}. ${item.draft.customerName || (item.draft.isWalkIn ? WALK_IN_NAME : 'New customer')} · ${new Date(item.draft.savedAt || Date.now()).toLocaleString('en-IN')}`).join('\n')
      const choice = Number(window.prompt(`Choose a saved order to resume, or Cancel to start a separate order:\n${choices}`))
      if (Number.isInteger(choice) && choice >= 1 && choice <= recoverable.length) sessionId = recoverable[choice - 1].id
    }
  }
  if (!sessionId) {
    sessionId = globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const value = Math.random() * 16 | 0
      return (c === 'x' ? value : (value & 3 | 8)).toString(16)
    })
    sessionStorage.setItem(DRAFT_SESSION_STORAGE_KEY, sessionId)
  }
  return sessionId
}

function readLocalDraft(sessionId) {
  try { return JSON.parse(localStorage.getItem(draftStorageKey(sessionId)) || 'null') } catch { return null }
}

function writeLocalDraft(sessionId, draft) {
  try {
    localStorage.setItem(draftStorageKey(sessionId), JSON.stringify(draft))
    const sessions = new Set(localDraftSessionIds())
    sessions.add(sessionId)
    localStorage.setItem(DRAFT_SESSIONS_INDEX_KEY, JSON.stringify([...sessions]))
  } catch { /* Backend save remains available. */ }
}

function clearLocalDraft(sessionId) {
  try {
    localStorage.removeItem(draftStorageKey(sessionId))
    localStorage.setItem(DRAFT_SESSIONS_INDEX_KEY, JSON.stringify(localDraftSessionIds().filter(id => id !== sessionId)))
  } catch { /* Nothing else to clear. */ }
}

function applyDraftSnapshot(snapshot, setters) {
  if (!snapshot) return
  setters.setCustomerName(snapshot.customerName || '')
  setters.setPhone(snapshot.phone || '')
  setters.setCustomerType(snapshot.customerType || 'RETAIL')
  setters.setSelectedCustomerId(snapshot.customerId ?? null)
  setters.setIsWalkIn(Boolean(snapshot.isWalkIn))
  setters.setOrderDate(snapshot.orderDate || toLocalInput(new Date()))
  setters.setCart(Array.isArray(snapshot.cart) && snapshot.cart.length ? snapshot.cart : [newRow()])
  setters.setPaymentMode(snapshot.paymentMode || 'CASH')
  setters.setAmountPaid(snapshot.amountPaid ?? '')
  setters.setReviewing(Boolean(snapshot.reviewing))
  setters.setEditing(null)
  setters.setView('new')
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '')
}

function toLocalInput(date) {
  const p = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`
}

function newRow() {
  return {
    key: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    query: '',
    productId: null,
    units: [],
    unitId: 'BASE',
    quantity: 1,
    discount: ''
  }
}

async function readError(response, fallback) {
  const body = await response.json().catch(() => ({}))
  return body.message || fallback
}

// Status and order date are kept in the invoice notes; line items come from the backend.
function parseOrder(invoice) {
  const notes = invoice.notes || ''
  const orderStatus = /Status:\s*(\w+)/.exec(notes)?.[1] || '—'
  const orderDate = /Order date:\s*([^;]+)/.exec(notes)?.[1]?.trim()
  return {
    orderStatus,
    date: orderDate || new Date(invoice.createdAt).toLocaleString('en-IN')
  }
}

// Totals for a saved order, rebuilt from its lines so the invoice matches the form.
function invoiceTotals(items) {
  const sum = pick => round2(items.reduce((total, item) => total + Number(pick(item) || 0), 0))
  const tax = sum(item => item.gstAmount)
  const cgst = round2(tax / 2)
  return {
    discount: sum(item => item.discount),
    taxable: round2(sum(item => item.lineTotal) - tax),
    cgst,
    sgst: round2(tax - cgst)
  }
}

// Selling prices are treated as GST-inclusive, so GST is backed out of the line total.
function lineDetails(line) {
  const unit = line.units.find(u => String(u.id) === line.unitId)
  const factor = unit ? Number(unit.baseQuantity) : 1
  const rate = unit && unit.sellingPrice != null ? Number(unit.sellingPrice) : line.sellingPrice * factor
  const quantity = Number(line.quantity)
  const gross = round2(quantity * rate)
  const discount = Math.min(Math.max(Number(line.discount) || 0, 0), gross)
  const total = round2(gross - discount)
  const gst = round2(total - total / (1 + line.gstRate / 100))
  const baseQuantity = quantity * factor
  return {
    unitLabel: unit ? unit.unitName : line.baseUnit,
    rate: round2(rate),
    gross,
    discount,
    total,
    gst,
    baseQuantity: Number(baseQuantity.toFixed(3)),
    overStock: baseQuantity > line.stock
  }
}

export default function Billing() {
  const [draftSessionId, setDraftSessionId] = useState(getBillingSessionId)
  const [initialDraft] = useState(() => {
    const draft = readLocalDraft(sessionStorage.getItem(DRAFT_SESSION_STORAGE_KEY))
    return draft && ['DRAFT', 'STOCK_ISSUE', 'READY'].includes(draft.status || 'DRAFT') ? draft : null
  })
  const [draftSessions, setDraftSessions] = useState(() => localDraftSessionIds().map(sessionId => {
    const payload = readLocalDraft(sessionId)
    return payload ? { sessionId, status: payload.status || 'DRAFT', payload, updatedAt: payload.savedAt } : null
  }).filter(Boolean))
  const [draftHydrated, setDraftHydrated] = useState(false)
  const [draftRecordId, setDraftRecordId] = useState(null)
  const [activeDraft, setActiveDraft] = useState(initialDraft)
  const latestDraftRef = useRef(null)
  const draftClosedRef = useRef(false)
  const cancelledSessionIdsRef = useRef(new Set())
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [customerName, setCustomerName] = useState(initialDraft?.customerName || '')
  const [phone, setPhone] = useState(initialDraft?.phone || '')
  const [customerType, setCustomerType] = useState(initialDraft?.customerType || 'RETAIL')
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialDraft?.customerId ?? null)
  const [isWalkIn, setIsWalkIn] = useState(Boolean(initialDraft?.isWalkIn))
  const [orderDate, setOrderDate] = useState(initialDraft?.orderDate || toLocalInput(new Date()))
  const [cart, setCart] = useState(Array.isArray(initialDraft?.cart) && initialDraft.cart.length ? initialDraft.cart : [newRow()])
  const [activeRow, setActiveRow] = useState(null)
  const [customerSuggestionsOpen, setCustomerSuggestionsOpen] = useState(false)
  const [activeCustomerSuggestion, setActiveCustomerSuggestion] = useState(-1)
  const customerFieldRef = useRef(null)
  const reviewDialogRef = useRef(null)
  const invoiceSheetRef = useRef(null)
  const [paymentMode, setPaymentMode] = useState(initialDraft?.paymentMode || 'CASH')
  const [amountPaid, setAmountPaid] = useState(initialDraft?.amountPaid ?? '')
  const [reviewing, setReviewing] = useState(Boolean(initialDraft?.reviewing))
  const [saving, setSaving] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [pdfSavedPath, setPdfSavedPath] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [view, setView] = useState(initialDraft ? 'new' : 'list')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [documentType, setDocumentType] = useState('tax')
  const [editing, setEditing] = useState(null)

  useEffect(() => {
    const dialog = reviewDialogRef.current
    if (!reviewing || view !== 'new' || !dialog) return undefined
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [reviewing, view])

  function upsertDraftSession(record) {
    setDraftSessions(current => [record, ...current.filter(item => item.sessionId !== record.sessionId)]
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))))
  }

  function removeDraftSession(sessionId) {
    setDraftSessions(current => current.filter(item => item.sessionId !== sessionId))
  }

  async function loadOrders(customerList) {
    const perCustomer = await Promise.all(customerList.map(async customer => {
      const response = await fetch(`/api/customers/${customer.id}/invoices`)
      if (!response.ok) return []
      const invoices = await response.json()
      return invoices.map(invoice => ({
        ...invoice,
        ...parseOrder(invoice),
        customerName: customer.name,
        customerPhone: customer.phone,
        customerType: customer.customerType || 'RETAIL',
        customerOutstandingBalance: Number(customer.outstandingBalance || 0)
      }))
    }))
    setOrders(perCustomer.flat().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)))
  }

  async function loadData() {
    setOrdersLoading(true)
    try {
      const [customerResponse, productResponse] = await Promise.all([
        fetch('/api/customers'),
        fetch('/api/products')
      ])
      if (!customerResponse.ok || !productResponse.ok) throw new Error('Could not load customers or products')
      const customerList = await customerResponse.json()
      setCustomers(customerList)
      const latestProducts = await productResponse.json()
      setProducts(latestProducts)
      setCart(current => current.map(line => {
        if (line.productId == null) return line
        const latest = latestProducts.find(product => product.id === line.productId)
        return latest ? { ...line, stock: Number(latest.availableStock), unavailable: false } : { ...line, stock: 0, unavailable: true }
      }))
      await loadOrders(customerList)
    } catch (err) {
      setError(err.message)
    } finally {
      setOrdersLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function restoreDraft() {
      const localDraft = readLocalDraft(draftSessionId)
      if (localDraft?.status === 'CANCELLED' || cancelledSessionIdsRef.current.has(draftSessionId)) {
        setActiveDraft(null)
        upsertDraftSession({ sessionId: draftSessionId, status: 'CANCELLED', payload: localDraft, updatedAt: localDraft.savedAt })
        fetch(`/api/billing-drafts/${draftSessionId}`, { method: 'DELETE' }).catch(() => {})
        setDraftHydrated(true)
        return
      }
      async function applySavedDraft(snapshot) {
        let restored = snapshot
        try {
          const productsResponse = await fetch('/api/products')
          if (productsResponse.ok) {
            const latestProducts = await productsResponse.json()
            setProducts(latestProducts)
            restored = {
              ...snapshot,
              cart: (snapshot.cart || []).map(line => {
                if (line.productId == null) return line
                const latest = latestProducts.find(product => product.id === line.productId)
                return latest ? { ...line, stock: Number(latest.availableStock), unavailable: false } : { ...line, stock: 0, unavailable: true }
              })
            }
          }
        } catch { /* Keep the stored snapshot if the backend cannot be reached. */ }
        if (cancelled) return
        applyDraftSnapshot(restored, { setCustomerName, setPhone, setCustomerType, setSelectedCustomerId, setIsWalkIn, setOrderDate, setCart, setPaymentMode, setAmountPaid, setReviewing, setEditing, setView })
      }
      try {
        const response = await fetch(`/api/billing-drafts/${draftSessionId}`)
        if (cancelled) return
        if (response.ok) {
          const record = await response.json()
          if (cancelled || draftClosedRef.current) return
          setDraftRecordId(record.id)
          if (['DRAFT', 'STOCK_ISSUE', 'READY'].includes(record.status)) {
            const serverDraft = { ...record.payload, status: record.status, savedAt: record.updatedAt }
            setActiveDraft(serverDraft)
            writeLocalDraft(draftSessionId, serverDraft)
            upsertDraftSession({ sessionId: draftSessionId, id: record.id, status: record.status, payload: record.payload, updatedAt: record.updatedAt })
            await applySavedDraft(serverDraft)
          } else if (record.status === 'CANCELLED') {
            const cancelledDraft = { ...record.payload, status: 'CANCELLED', savedAt: record.updatedAt }
            writeLocalDraft(draftSessionId, cancelledDraft)
            upsertDraftSession({ sessionId: draftSessionId, id: record.id, status: 'CANCELLED', payload: record.payload, updatedAt: record.updatedAt })
            setActiveDraft(null)
          } else {
            clearLocalDraft(draftSessionId)
            removeDraftSession(draftSessionId)
            setActiveDraft(null)
          }
        } else if (response.status !== 404) {
          throw new Error('Could not load saved order draft')
        } else if (localDraft) {
          setActiveDraft(localDraft)
            await applySavedDraft(localDraft)
        }
      } catch {
        if (!cancelled && localDraft) {
          setActiveDraft(localDraft)
          await applySavedDraft(localDraft)
        }
      } finally {
        if (!cancelled) setDraftHydrated(true)
      }
    }
    restoreDraft()
    return () => { cancelled = true }
  }, [draftSessionId])

  async function openNewOrder() {
    setError('')
    setMessage('')
    const nextSessionId = createBillingSessionId()
    sessionStorage.setItem(DRAFT_SESSION_STORAGE_KEY, nextSessionId)
    draftClosedRef.current = false
    latestDraftRef.current = null
    setDraftSessionId(nextSessionId)
    setDraftHydrated(false)
    setDraftRecordId(null)
    setActiveDraft(null)
    resetOrder()
    setView('new')
  }

  function openDraftSession(draft) {
    setError('')
    setMessage('')
    if (draft.sessionId === draftSessionId) {
      setView('new')
      return
    }
    sessionStorage.setItem(DRAFT_SESSION_STORAGE_KEY, draft.sessionId)
    draftClosedRef.current = false
    latestDraftRef.current = null
    setDraftSessionId(draft.sessionId)
    setDraftHydrated(false)
    setDraftRecordId(null)
    setActiveDraft(null)
    setEditing(null)
    setView('new')
  }

  async function openEdit(order) {
    setError('')
    setMessage('')
    const items = order.items || []
    const missing = items.filter(item => !products.some(p => item.productId != null ? p.id === item.productId : p.sku === item.sku))
    if (missing.length) {
      setError(`Cannot edit ${order.invoiceNumber}: ${missing.map(item => item.productName).join(', ')} is no longer in the product list`)
      return
    }
    const rows = await Promise.all(items.map(async item => {
      const product = products.find(p => item.productId != null ? p.id === item.productId : p.sku === item.sku)
      const units = await fetchUnits(product.id)
      const unit = units.find(u => u.unitName === item.unitName)
      return {
        ...newRow(),
        query: product.name,
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category || '',
        sellingPrice: Number(product.sellingPrice),
        gstRate: Number(product.gstRate) || 0,
        stock: Number(product.availableStock),
        baseUnit: product.unit,
        units,
        unitId: unit ? String(unit.id) : 'BASE',
        quantity: Number(item.quantity),
        discount: item.discount ? String(item.discount) : ''
      }
    }))
    setCustomerName(order.customerName)
    setPhone(order.customerPhone)
    setCustomerType(order.customerType || 'RETAIL')
    setSelectedCustomerId(order.customerId ?? null)
    setIsWalkIn(order.customerPhone === WALK_IN_PHONE)
    setOrderDate(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(order.date)
      ? order.date.replace(' ', 'T')
      : toLocalInput(new Date(order.createdAt)))
    setCart(rows.length ? rows : [newRow()])
    setActiveRow(null)
    setAmountPaid('')
    setReviewing(false)
    setEditing(order)
    setView('new')
  }

  function openOrder(order) {
    setMessage('')
    setPdfSavedPath('')
    setError('')
    setSelectedOrder(order)
    setView('detail')
  }

  async function downloadSavedInvoice(order) {
    setError('')
    setPdfSavedPath('')
    setDownloadingPdf(true)
    try {
      const response = await fetch(`/api/invoices/${order.id}/pdf?documentType=${documentType}`, { method: 'POST' })
      if (!response.ok) throw new Error(await readError(response, 'Could not save the invoice PDF'))
      const result = await response.json()
      setPdfSavedPath(result.savedPath || '')
      setMessage(`PDF saved to ${result.savedPath || 'the configured invoice folder'}`)
    } catch (err) {
      setError(err.message || 'Could not save the invoice PDF')
    } finally {
      setDownloadingPdf(false)
    }
  }

  function showSavedOrder(invoice, customerId) {
    const customer = customers.find(item => item.id === customerId)
    setSelectedOrder({
      ...invoice,
      ...parseOrder(invoice),
      customerId,
      customerName: customer?.name || (isWalkIn ? WALK_IN_NAME : customerName),
      customerPhone: customer?.phone || phone
    })
    setView('detail')
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    let cancelled = false
    async function syncDraftSessionStatuses() {
      const storedSessions = new Map(localDraftSessionIds().map(sessionId => [sessionId, readLocalDraft(sessionId)]).filter(([, payload]) => payload))
      let serverRecords = []
      try {
        const response = await fetch('/api/billing-drafts')
        if (response.ok) serverRecords = await response.json()
      } catch { /* Local drafts remain available while offline. */ }
      const serverBySession = new Map((Array.isArray(serverRecords) ? serverRecords : [])
        .filter(record => record && typeof record.sessionId === 'string')
        .map(record => [record.sessionId, record]))
      const sessionIds = new Set([...storedSessions.keys(), ...serverBySession.keys()])
      const synced = [...sessionIds].flatMap(sessionId => {
        const local = readLocalDraft(sessionId) || storedSessions.get(sessionId)
        const server = serverBySession.get(sessionId)
        if (cancelledSessionIdsRef.current.has(sessionId)) {
          const payload = { ...(local || server?.payload || {}), status: 'CANCELLED' }
          writeLocalDraft(sessionId, payload)
          if (server?.status !== 'CANCELLED') fetch(`/api/billing-drafts/${sessionId}`, { method: 'DELETE' }).catch(() => {})
          return [{ sessionId, id: server?.id, status: 'CANCELLED', payload, updatedAt: payload.savedAt || server?.updatedAt }]
        }
        if (server?.status === 'COMPLETED') {
          clearLocalDraft(sessionId)
          return []
        }
        if (local?.status === 'CANCELLED' && server?.status !== 'CANCELLED') {
          fetch(`/api/billing-drafts/${sessionId}`, { method: 'DELETE' }).catch(() => {})
          return [{ sessionId, id: server?.id, status: 'CANCELLED', payload: local, updatedAt: local.savedAt }]
        }
        if (server) {
          const payload = { ...server.payload, status: server.status, savedAt: server.updatedAt }
          writeLocalDraft(sessionId, payload)
          return [{ sessionId, id: server.id, status: server.status, payload: server.payload, updatedAt: server.updatedAt }]
        }
        return local ? [{ sessionId, status: local.status || 'DRAFT', payload: local, updatedAt: local.savedAt }] : []
      })
      if (!cancelled) setDraftSessions(synced.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))))
    }
    syncDraftSessionStatuses()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!customerSuggestionsOpen) return undefined
    function closeCustomerSuggestions(event) {
      if (!customerFieldRef.current?.contains(event.target)) setCustomerSuggestionsOpen(false)
    }
    document.addEventListener('mousedown', closeCustomerSuggestions)
    return () => document.removeEventListener('mousedown', closeCustomerSuggestions)
  }, [customerSuggestionsOpen])

  async function fetchUnits(productId) {
    try {
      const response = await fetch(`/api/products/${productId}/units`)
      return response.ok ? (await response.json()).filter(u => u.unitType !== 'PURCHASE') : []
    } catch {
      return []
    }
  }

  async function selectProduct(key, product) {
    setError('')
    setMessage('')
    const units = await fetchUnits(product.id)
    setCart(current => {
      const rowIndex = current.findIndex(line => line.key === key)
      const updated = current.map(line => line.key === key ? {
        ...line,
        query: product.name,
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category || '',
        sellingPrice: Number(product.sellingPrice),
        gstRate: Number(product.gstRate) || 0,
        stock: Number(product.availableStock),
        baseUnit: product.unit,
        units,
        unitId: 'BASE',
        quantity: 1
      } : line)
      const hasBlankRowAfter = current.slice(rowIndex + 1).some(line => line.productId == null && !line.query.trim())
      return rowIndex === current.length - 1 && !hasBlankRowAfter ? [...updated, newRow()] : updated
    })
    setActiveRow(null)
  }

  function updateLine(key, changes) {
    setCart(current => current.map(line => line.key === key ? { ...line, ...changes } : line))
  }

  function removeLine(key) {
    setCart(current => current.filter(line => line.key !== key))
  }

  function addRow() {
    const row = newRow()
    setCart(current => [...current, row])
    setActiveRow(row.key)
  }

  function matchesFor(query) {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return products
      .filter(p => `${p.name} ${p.sku} ${p.category || ''}`.toLowerCase().includes(q))
      .slice(0, 8)
  }

  function showNoMatch(line, matches) {
    return activeRow === line.key && line.productId == null && line.query.trim() !== '' && matches.length === 0
  }

  const rows = cart.map(line => ({ line, ...(line.productId != null ? lineDetails(line) : {}) }))
  const lines = rows.filter(row => row.line.productId != null)
  const hasZeroPrice = lines.some(item => item.rate === 0)
  const grandTotal = round2(lines.reduce((sum, item) => sum + item.total, 0))
  const gstTotal = round2(lines.reduce((sum, item) => sum + item.gst, 0))
  const taxableTotal = round2(grandTotal - gstTotal)
  const totalDiscount = round2(lines.reduce((sum, item) => sum + item.discount, 0))
  const quantitiesByProduct = new Map()
  lines.forEach(item => quantitiesByProduct.set(item.line.productId, (quantitiesByProduct.get(item.line.productId) || 0) + item.baseQuantity))
  const hasOverStock = lines.some(item => (quantitiesByProduct.get(item.line.productId) || 0) > item.line.stock)
  const stockShortages = [...quantitiesByProduct.entries()].flatMap(([productId, requested]) => {
    const line = lines.find(item => item.line.productId === productId)?.line
    const available = Number(line?.stock || 0)
    return line && requested > available ? [{ name: line.name, unit: line.baseUnit, shortage: requested - available }] : []
  })
  const phoneDigits = normalizePhone(phone)
  const matchedCustomer = isWalkIn
    ? customers.find(c => normalizePhone(c.phone) === WALK_IN_PHONE)
    : customers.find(c => c.id === selectedCustomerId) || (phoneDigits && customers.find(c => normalizePhone(c.phone) === phoneDigits))
  const paid = editing ? Number(editing.paidAmount) : amountPaid === '' ? 0 : Number(amountPaid)
  const paymentNow = editing && amountPaid !== '' ? Number(amountPaid) : 0
  const customerOutstanding = Number(matchedCustomer?.outstandingBalance || 0)
  const maxPaymentAmount = editing
    ? isWalkIn
      ? Math.max(0, grandTotal - paid)
      : Math.max(0, customerOutstanding + grandTotal - Number(editing.totalAmount || 0))
    : isWalkIn || !matchedCustomer
      ? grandTotal
      : Math.max(0, customerOutstanding + grandTotal)
  const projectedPaid = paid + paymentNow
  const paymentStatus = !lines.length ? '' : projectedPaid >= grandTotal ? 'Paid' : projectedPaid > 0 ? 'Partially paid' : 'Unpaid'

  const customerSuggestions = customers.filter(customer => {
    const query = customerName.trim().toLocaleLowerCase()
    if (!query) return true
    return [customer.name, customer.phone, customer.email, customer.gstin]
      .some(value => String(value || '').toLocaleLowerCase().includes(query))
  })

  function selectCustomerSuggestion(customer) {
    setCustomerName(customer.name || '')
    setPhone(customer.phone || '')
    setCustomerType(customer.customerType || 'RETAIL')
    setSelectedCustomerId(customer.id)
    setCustomerSuggestionsOpen(false)
    setActiveCustomerSuggestion(-1)
  }

  function handleCustomerKeyDown(event) {
    if (event.key === 'Escape') {
      setCustomerSuggestionsOpen(false)
      setActiveCustomerSuggestion(-1)
    } else if (event.key === 'ArrowDown' && customerSuggestions.length) {
      event.preventDefault()
      setCustomerSuggestionsOpen(true)
      setActiveCustomerSuggestion(current => (current + 1) % customerSuggestions.length)
    } else if (event.key === 'ArrowUp' && customerSuggestions.length) {
      event.preventDefault()
      setCustomerSuggestionsOpen(true)
      setActiveCustomerSuggestion(current => current <= 0 ? customerSuggestions.length - 1 : current - 1)
    } else if (event.key === 'Enter' && customerSuggestionsOpen && customerSuggestions.length) {
      event.preventDefault()
      selectCustomerSuggestion(customerSuggestions[Math.max(activeCustomerSuggestion, 0)])
    }
  }
  const balanceAfter = isWalkIn
    ? round2(grandTotal - projectedPaid)
    : matchedCustomer
      ? round2(Number(matchedCustomer.outstandingBalance || 0) + (editing ? grandTotal - Number(editing.totalAmount || 0) - paymentNow : grandTotal - paid))
      : null

  if (!draftClosedRef.current && view === 'new' && !editing) {
    latestDraftRef.current = {
      customerId: matchedCustomer?.id ?? selectedCustomerId ?? null, customerName, phone, customerType, isWalkIn, orderDate,
      cart, paymentMode, amountPaid, reviewing,
      status: stockShortages.length ? 'STOCK_ISSUE' : lines.length ? 'READY' : 'DRAFT',
      savedAt: latestDraftRef.current?.savedAt || new Date().toISOString()
    }
  }

  useEffect(() => {
    if (!draftHydrated || view !== 'new' || editing || draftClosedRef.current) return
    const snapshot = {
      customerId: matchedCustomer?.id ?? selectedCustomerId ?? null,
      customerName,
      phone,
      customerType,
      isWalkIn,
      orderDate,
      cart,
      paymentMode,
      amountPaid,
      reviewing,
      savedAt: new Date().toISOString()
    }
    const draftStatus = stockShortages.length ? 'STOCK_ISSUE' : lines.length ? 'READY' : 'DRAFT'
    const record = { ...snapshot, status: draftStatus }
    latestDraftRef.current = record
    setActiveDraft(record)
    writeLocalDraft(draftSessionId, record)
    upsertDraftSession({ sessionId: draftSessionId, id: draftRecordId, status: draftStatus, payload: snapshot, updatedAt: snapshot.savedAt })
    const timer = window.setTimeout(async () => {
      if (draftClosedRef.current || latestDraftRef.current?.savedAt !== snapshot.savedAt) return
      try {
        const response = await fetch(`/api/billing-drafts/${draftSessionId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: draftStatus, payload: snapshot })
        })
        if (response.ok) {
          const saved = await response.json()
          if (draftClosedRef.current || latestDraftRef.current?.savedAt !== snapshot.savedAt) return
          setDraftRecordId(saved.id)
          setActiveDraft(current => current ? { ...current, savedAt: saved.updatedAt, status: saved.status } : current)
          upsertDraftSession({ sessionId: draftSessionId, id: saved.id, status: saved.status, payload: snapshot, updatedAt: saved.updatedAt })
        }
      } catch { /* The local recovery copy remains available while offline. */ }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draftHydrated, view, editing, draftSessionId, matchedCustomer?.id, selectedCustomerId, customerName, phone, isWalkIn, orderDate, cart, paymentMode, amountPaid, reviewing, stockShortages.length, lines.length])

  useEffect(() => () => {
    const draft = latestDraftRef.current
    if (!draft) return
    writeLocalDraft(draftSessionId, draft)
    const { status: draftStatus, ...payload } = draft
    fetch(`/api/billing-drafts/${draftSessionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: draftStatus, payload }),
      keepalive: true
    }).catch(() => {})
  }, [draftSessionId])

  async function createCustomer() {
    const body = isWalkIn
      ? { name: WALK_IN_NAME, phone: WALK_IN_PHONE, customerType: 'RETAIL' }
      : { name: customerName.trim(), phone: phone.trim(), customerType }
    const response = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!response.ok) throw new Error(await readError(response, 'Could not create the customer'))
    return (await response.json()).id
  }

  async function updateExistingCustomerType(customerId) {
    const customer = customers.find(item => item.id === customerId)
    if (!customer || customer.customerType === customerType) return
    const response = await fetch(`/api/customers/${customerId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        gstin: customer.gstin,
        customerType,
        address: customer.address,
        city: customer.city,
        state: customer.state,
        pincode: customer.pincode,
        creditLimit: customer.creditLimit
      })
    })
    if (!response.ok) throw new Error(await readError(response, 'Could not update the customer type'))
  }

  function resetOrder() {
    setCustomerName('')
    setPhone('')
    setCustomerType('RETAIL')
    setSelectedCustomerId(null)
    setIsWalkIn(false)
    setOrderDate(toLocalInput(new Date()))
    setCart([newRow()])
    setActiveRow(null)
    setAmountPaid('')
    setReviewing(false)
    setEditing(null)
  }

  async function cancelDraft() {
    if (!window.confirm('Cancel this draft order? It will stay in Cancelled history and cannot be resumed.')) return
    draftClosedRef.current = true
    const cancelledSnapshot = { ...(latestDraftRef.current || activeDraft || readLocalDraft(draftSessionId) || {}), status: 'CANCELLED', savedAt: new Date().toISOString() }
    cancelledSessionIdsRef.current.add(draftSessionId)
    latestDraftRef.current = null
    writeLocalDraft(draftSessionId, cancelledSnapshot)
    upsertDraftSession({ sessionId: draftSessionId, id: draftRecordId, status: 'CANCELLED', payload: cancelledSnapshot, updatedAt: cancelledSnapshot.savedAt })
    setActiveDraft(null)
    setDraftRecordId(null)
    try { await fetch(`/api/billing-drafts/${draftSessionId}`, { method: 'DELETE' }) } catch { /* The cancelled status is preserved locally. */ }
    resetOrder()
    setView('list')
  }

  async function cancelAllDrafts() {
    if (!activeDraftSessions.length) return
    if (!window.confirm(`Cancel all ${activeDraftSessions.length} active draft orders? They will remain in cancelled history and cannot be resumed.`)) return
    const cancelledAt = new Date().toISOString()
    const sessions = activeDraftSessions.map(draft => {
      const payload = { ...(draft.payload || {}), status: 'CANCELLED', savedAt: cancelledAt }
      cancelledSessionIdsRef.current.add(draft.sessionId)
      writeLocalDraft(draft.sessionId, payload)
      return { ...draft, status: 'CANCELLED', payload, updatedAt: cancelledAt }
    })
    setDraftSessions(current => current.map(draft => sessions.find(item => item.sessionId === draft.sessionId) || draft))
    await Promise.all(sessions.map(draft => fetch(`/api/billing-drafts/${draft.sessionId}`, { method: 'DELETE' }).catch(() => null)))
    if (sessions.some(draft => draft.sessionId === draftSessionId)) {
      draftClosedRef.current = true
      latestDraftRef.current = null
      setActiveDraft(null)
      setDraftRecordId(null)
      resetOrder()
      setView('list')
    }
  }

  async function saveOrder() {
    setError('')
    setMessage('')
    if (!isWalkIn && !phoneDigits) return setError('Enter the customer phone number, or tick Walk-in customer')
    if (!lines.length) return setError('Add at least one product')
    if (hasOverStock) return setError('Some quantities are more than the available stock')
    if (editing && grandTotal < paid) return setError(`Total cannot be less than the ${paid.toFixed(2)} already paid`)
    if (!Number.isFinite(paid) || paid < 0) return setError('Enter a valid payment amount')
    if (!editing && paid > maxPaymentAmount) return setError(`Amount received cannot exceed the customer's total outstanding balance of ${maxPaymentAmount.toFixed(2)}`)
    if (editing && (!Number.isFinite(paymentNow) || paymentNow < 0 || paymentNow > maxPaymentAmount)) return setError(`Additional payment must be between 0 and the customer's remaining balance of ${maxPaymentAmount.toFixed(2)}`)
    if (!matchedCustomer && !isWalkIn && !customerName.trim()) return setError('Enter the customer name for a new customer')

    setSaving(true)
    try {
      const customerId = matchedCustomer ? matchedCustomer.id : await createCustomer()
      if (matchedCustomer) await updateExistingCustomerType(customerId)
      const items = lines.map(item => ({
        productName: item.line.name,
        productId: item.line.productId,
        sku: item.line.sku,
        unitName: item.unitLabel,
        quantity: Number(item.line.quantity),
        baseQuantity: Number(item.baseQuantity.toFixed(3)),
        unitPrice: item.rate,
        discount: item.discount,
        lineTotal: item.total,
        gstRate: Number(item.line.gstRate) || 0,
        gstAmount: item.gst
      }))
      const notes = `Status: completed; Order date: ${orderDate.replace('T', ' ')}`
      if (editing) {
        const updateResponse = await fetch(`/api/customers/${customerId}/invoices/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: grandTotal, notes, items })
        })
        if (!updateResponse.ok) throw new Error(await readError(updateResponse, 'Could not update the order'))
        if (paymentNow > 0) {
          const invoiceDue = Math.max(0, grandTotal - paid)
          const invoicePayment = isWalkIn ? paymentNow : Math.min(paymentNow, invoiceDue)
          const customerPayment = isWalkIn ? 0 : paymentNow - invoicePayment
          if (invoicePayment > 0) {
            const paymentResponse = await fetch(`/api/customers/${customerId}/invoices/${editing.id}/payments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ amount: invoicePayment, paymentMode, remarks: `Paid against ${editing.invoiceNumber}` })
            })
            if (!paymentResponse.ok) {
              const reason = await readError(paymentResponse, 'payment failed')
              setError(`Order ${editing.invoiceNumber} was updated, but its payment was not recorded: ${reason}. You can retry it here.`)
              setEditing({ ...editing, totalAmount: grandTotal, paidAmount: paid, dueAmount: grandTotal - paid })
              setAmountPaid('')
              await loadData()
              return
            }
          }
          if (customerPayment > 0) {
            const paymentResponse = await fetch(`/api/customers/${customerId}/payments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ amount: customerPayment, paymentMode, remarks: `Additional customer balance payment during ${editing.invoiceNumber}` })
            })
            if (!paymentResponse.ok) {
              const reason = await readError(paymentResponse, 'payment failed')
              setError(`Order ${editing.invoiceNumber} was updated and ${money(invoicePayment)} was applied to it, but the extra customer payment was not recorded: ${reason}. Record the remainder from Payments.`)
              await loadData()
              return
            }
          }
        }
        setMessage(paymentNow > 0
          ? `Order ${editing.invoiceNumber} confirmed and payment ${money(paymentNow)} recorded.`
          : `Order ${editing.invoiceNumber} confirmed.`)
        resetOrder()
        await loadData()
        setSelectedOrder(null)
        setOrderStatusFilter('ALL')
        setView('list')
        return
      }
      const invoiceResponse = await fetch(`/api/customers/${customerId}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: grandTotal, notes, items })
      })
      if (!invoiceResponse.ok) throw new Error(await readError(invoiceResponse, 'Could not save the order'))
      const invoice = await invoiceResponse.json()
      let savedInvoice = invoice
      draftClosedRef.current = true
      latestDraftRef.current = null
      clearLocalDraft(draftSessionId)
      removeDraftSession(draftSessionId)
      setActiveDraft(null)
      setDraftRecordId(null)
      try { await fetch(`/api/billing-drafts/${draftSessionId}/completed`, { method: 'POST' }) } catch { /* The invoice is already saved; local recovery was cleared. */ }

      if (paid > 0) {
        const invoicePayment = isWalkIn ? paid : Math.min(paid, grandTotal)
        const customerPayment = isWalkIn ? 0 : paid - invoicePayment
        if (invoicePayment > 0) {
          const paymentResponse = await fetch(`/api/customers/${customerId}/invoices/${invoice.id}/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: invoicePayment, paymentMode, remarks: `Paid against ${invoice.invoiceNumber}` })
          })
          if (!paymentResponse.ok) {
            const reason = await readError(paymentResponse, 'payment failed')
            setError(`Order ${invoice.invoiceNumber} was saved, but the payment was not recorded: ${reason}. Record it from Payments.`)
            resetOrder()
            await loadData()
            showSavedOrder(invoice, customerId)
            return
          }
          savedInvoice = await paymentResponse.json()
        }
        if (customerPayment > 0) {
          const paymentResponse = await fetch(`/api/customers/${customerId}/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: customerPayment, paymentMode, remarks: `Additional customer balance payment with ${invoice.invoiceNumber}` })
          })
          if (!paymentResponse.ok) {
            const reason = await readError(paymentResponse, 'payment failed')
            setError(`Order ${invoice.invoiceNumber} was saved and ${money(invoicePayment)} was applied to it, but the extra customer payment was not recorded: ${reason}. Record the remainder from Payments.`)
            resetOrder()
            await loadData()
            showSavedOrder(savedInvoice, customerId)
            return
          }
        }
      }

      setMessage(`Order ${invoice.invoiceNumber} saved.`)
      resetOrder()
      await loadData()
      showSavedOrder(savedInvoice, customerId)
    } catch (err) {
      setError(err.message || 'Could not save the order')
    } finally {
      setSaving(false)
    }
  }

  async function deleteOrder(order) {
    if (!window.confirm(`Delete order ${order.invoiceNumber}? Its amount will be removed from the customer's balance.`)) return
    setError('')
    try {
      const response = await fetch(`/api/customers/${order.customerId}/invoices/${order.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error(await readError(response, 'Could not delete the order'))
      setSelectedOrder(null)
      setView('list')
      await loadData()
    } catch (err) {
      setError(err.message || 'Could not delete the order')
    }
  }

  const activeDraftSessions = draftSessions.filter(draft => ['DRAFT', 'STOCK_ISSUE', 'READY'].includes(draft.status))
  const cancelledDraftSessions = draftSessions.filter(draft => draft.status === 'CANCELLED')
  const unifiedOrders = [
    ...draftSessions.map(draft => {
      const payload = draft.payload || {}
      const totalAmount = (Array.isArray(payload.cart) ? payload.cart : []).reduce((total, line) => {
        if (line.productId == null) return total
        try { return total + lineDetails({ ...line, units: Array.isArray(line.units) ? line.units : [] }).total }
        catch { return total }
      }, 0)
      return {
        kind: 'draft', sessionId: draft.sessionId, status: draft.status,
        invoiceNumber: `Draft ${String(draft.sessionId).slice(-4).toUpperCase()}`,
        date: payload.orderDate ? new Date(payload.orderDate).toLocaleString('en-IN') : draft.updatedAt ? new Date(draft.updatedAt).toLocaleString('en-IN') : 'Saved draft',
        customerName: payload.isWalkIn ? WALK_IN_NAME : payload.customerName || 'New customer',
        customerPhone: payload.phone || '', totalAmount, taxAmount: null, paidAmount: null, dueAmount: null
      }
    }),
    ...orders.map(order => ({ ...order, kind: 'completed' }))
  ].filter(order => orderStatusFilter === 'ALL'
    || (orderStatusFilter === 'DRAFTS' && order.kind === 'draft' && order.status !== 'CANCELLED')
    || (orderStatusFilter === 'CANCELLED' && order.kind === 'draft' && order.status === 'CANCELLED')
    || (orderStatusFilter === 'COMPLETED' && order.kind === 'completed'))
  if (view === 'detail' && selectedOrder) {
    const order = orders.find(o => o.id === selectedOrder.id && o.customerId === selectedOrder.customerId) || selectedOrder
    const fixed = value => Number(value || 0).toFixed(2)
    const hasPayments = Number(order.paidAmount) > 0
    const totals = invoiceTotals(order.items || [])
    const customerRemainingBalance = order.customerPhone === WALK_IN_PHONE
      ? null
      : Number(order.customerOutstandingBalance ?? customers.find(customer => customer.id === order.customerId)?.outstandingBalance ?? order.dueAmount ?? 0)
    return <section className="content billing-page">
      <div className="panel">
        <div className="panel-title billing-list-title no-print">
          <h3>Order {order.invoiceNumber}</h3>
          <div className="billing-list-actions">
            <button type="button" className="secondary-btn" onClick={() => openEdit(order)}>Edit</button>
            <button
              type="button"
              className="secondary-btn danger-btn"
              onClick={() => deleteOrder(order)}
              disabled={hasPayments}
              title={hasPayments ? 'Orders with payments cannot be deleted' : 'Delete this order'}
            >Delete</button>
            <div className="doc-switch">
              <button type="button" className={documentType === 'tax' ? 'doc-option active' : 'doc-option'} aria-pressed={documentType === 'tax'} onClick={() => setDocumentType('tax')}>Tax invoice</button>
              <button type="button" className={documentType === 'bill' ? 'doc-option active' : 'doc-option'} aria-pressed={documentType === 'bill'} onClick={() => setDocumentType('bill')}>Bill</button>
            </div>
            <button type="button" className="secondary-btn" onClick={() => downloadSavedInvoice(order)} disabled={downloadingPdf}>{downloadingPdf ? 'Saving PDF...' : `Download ${documentType === 'tax' ? 'tax invoice' : 'bill'}`}</button>
            <button type="button" className="secondary-btn" onClick={() => setView('list')}>Close</button>
          </div>
        </div>
        {pdfSavedPath && <div className="success-banner no-print" role="status">PDF saved to {pdfSavedPath}</div>}
        <div className="billing-body invoice-sheet" ref={invoiceSheetRef}>
          {error && <div className="error-banner">{error}</div>}
          <div className="invoice-head">
            <div><h2>N&amp;N Mart</h2><small>{documentType === 'tax' ? 'Tax invoice' : 'Bill'}</small></div>
            <div className="invoice-head-right"><b>{order.invoiceNumber}</b><small>{order.date}</small></div>
          </div>
          <p className="order-meta"><b>Customer:</b> {order.customerName} ({order.customerPhone})</p>
          <p className="order-meta"><b>Status:</b> {order.orderStatus}</p>
          {order.items?.length
            ? <table className="bill-table order-items-table">
                <thead>
                  <tr><th>#</th><th>Product</th><th>Qty</th><th>Rate</th><th>Discount</th>{documentType === 'tax' && <><th>Taxable</th><th>GST</th></>}<th>Amount</th></tr>
                </thead>
                <tbody>
                  {order.items.map(item => <tr key={item.lineNo}>
                    <td>{item.lineNo}</td>
                    <td>{item.productName}{item.unitName && <small>{item.unitName}</small>}</td>
                    <td>{Number(item.quantity)}</td>
                    <td>{fixed(item.unitPrice)}</td>
                    <td>{fixed(item.discount)}</td>
                    {documentType === 'tax' && <>
                      <td>{fixed(item.lineTotal - item.gstAmount)}</td>
                      <td>{fixed(item.gstAmount)}<small>{Number(item.gstRate || 0)}%</small></td>
                    </>}
                    <td>{fixed(item.lineTotal)}</td>
                  </tr>)}
                </tbody>
              </table>
            : <p className="billing-empty">No item details saved for this order.</p>}
          {order.items?.length
            ? <div className="bill-totals invoice-totals">
                <div><span>Discount</span><b>{fixed(totals.discount)}</b></div>
                {documentType === 'tax' && <>
                  <div><span>Taxable value</span><b>{fixed(totals.taxable)}</b></div>
                  <div><span>CGST</span><b>{fixed(totals.cgst)}</b></div>
                  <div><span>SGST</span><b>{fixed(totals.sgst)}</b></div>
                </>}
                <div className="grand"><span>Bill total</span><b>{fixed(order.totalAmount)}</b></div>
                <div><span>Paid</span><b>{fixed(order.paidAmount)}</b></div>
                <div><span>Invoice balance</span><b>{fixed(order.dueAmount)}</b></div>
                {customerRemainingBalance !== null && <div className="grand"><span>Customer remaining balance</span><b>{fixed(customerRemainingBalance)}</b></div>}
              </div>
            : <p className="order-totals">
                <b>Total: {fixed(order.totalAmount)}</b> &nbsp; Paid: {fixed(order.paidAmount)} &nbsp; Invoice balance: {fixed(order.dueAmount)}{customerRemainingBalance !== null && <> &nbsp; Customer remaining balance: {fixed(customerRemainingBalance)}</>} ({order.orderStatus})
              </p>}
        </div>
      </div>
    </section>
  }

  if (view === 'list') return <section className="content billing-page">
    <div className="panel">
      <div className="panel-title billing-list-title">
        <h3>Orders</h3>
        <div className="billing-list-actions">
          <button type="button" className="secondary-btn" onClick={loadData} disabled={ordersLoading}>Refresh</button>
          <button type="button" className="primary-btn" onClick={openNewOrder}><Plus size={15} /> New order</button>
        </div>
      </div>
      <div className="billing-body">
        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner" role="status">{message}</div>}
        <div className="billing-order-filters" aria-label="Filter orders by status">
          {[['ALL', 'All orders'], ['DRAFTS', `Drafts (${activeDraftSessions.length})`], ['COMPLETED', `Completed (${orders.length})`], ['CANCELLED', `Cancelled (${cancelledDraftSessions.length})`]].map(([status, label]) => <button type="button" key={status} className={orderStatusFilter === status ? 'active' : ''} onClick={() => setOrderStatusFilter(status)}>{label}</button>)}
          {activeDraftSessions.length > 1 && <button type="button" className="billing-order-cancel-all" onClick={cancelAllDrafts}>Cancel all drafts</button>}
        </div>
        {ordersLoading && !unifiedOrders.length && <p className="billing-empty">Loading orders…</p>}
        {!ordersLoading && !unifiedOrders.length && <p className="billing-empty">No orders in this view.</p>}
        {unifiedOrders.length > 0 && <div className="table-wrap">
          <table className="bill-table">
            <thead><tr><th>Order no.</th><th>Order date</th><th>Customer</th><th>Status</th><th>Total</th><th>Tax</th><th>Paid</th><th>Due</th><th>Payment</th></tr></thead>
            <tbody>
              {unifiedOrders.map(order => <tr key={order.kind === 'draft' ? `draft-${order.sessionId}` : `${order.customerId}-${order.id}`}>
                <td>{order.kind === 'draft'
                  ? ['DRAFT', 'READY', 'STOCK_ISSUE'].includes(order.status) ? <button type="button" className="order-link" onClick={() => openDraftSession(draftSessions.find(draft => draft.sessionId === order.sessionId))}>{order.invoiceNumber}</button> : order.invoiceNumber
                  : <button type="button" className="order-link" onClick={() => openOrder(order)}>{order.invoiceNumber}</button>}</td>
                <td>{order.date}</td>
                <td><b>{order.customerName}</b><small>{order.customerPhone}</small></td>
                <td><span className={`billing-status-chip ${String(order.kind === 'draft' ? order.status : order.orderStatus || 'completed').toLowerCase()}`}>{String(order.kind === 'draft' ? order.status : order.orderStatus || 'completed').replaceAll('_', ' ').replace(/^./, value => value.toUpperCase())}</span></td>
                <td>{money(order.totalAmount)}</td>
                <td>{order.kind === 'draft' ? '—' : money(order.taxAmount)}</td>
                <td>{order.kind === 'draft' ? '—' : money(order.paidAmount)}</td>
                <td>{order.kind === 'draft' ? '—' : money(order.dueAmount)}</td>
                <td>{order.kind === 'draft' ? '—' : <span className={`billing-status-chip payment-${String(order.status || '').toLowerCase()}`}>{({ PAID: 'Paid', PARTIAL: 'Partially paid', UNPAID: 'Unpaid' })[order.status] || order.status}</span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </div>
    </div>
  </section>

  return <section className="content billing-page">
    <div className="panel billing-order-editor">
      <div className="panel-title billing-list-title">
        <h3>{editing ? `Edit order ${editing.invoiceNumber}` : 'New order'}</h3>
        <div className="billing-draft-actions">{!editing && <span className="billing-draft-status">{draftRecordId ? 'Draft saved to server' : 'Draft saved locally'}</span>}<button type="button" className="secondary-btn" onClick={() => setView('list')} disabled={saving}>Back to orders</button>{!editing && <button type="button" className="secondary-btn" onClick={cancelDraft} disabled={saving || !draftHydrated}>Cancel draft</button>}</div>
      </div>
      <div className="billing-body">
        {stockShortages.length > 0 && <div className="billing-warning billing-draft-shortage"><b>Stock issue:</b> {stockShortages.map(item => `${item.name} short by ${item.shortage.toFixed(3)} ${item.unit}`).join('; ')}. This draft is saved. Update Inventory, then return here to refresh stock and continue.</div>}
        <div className="billing-info-grid">
          <Field label="Customer name">
            <div className="billing-customer-field" ref={customerFieldRef}>
              <input
                value={isWalkIn ? WALK_IN_NAME : customerName}
                disabled={isWalkIn}
                role="combobox"
                aria-label="Customer name"
                aria-expanded={!isWalkIn && customerSuggestionsOpen}
                aria-controls="billing-customer-suggestions"
                aria-autocomplete="list"
                onFocus={() => { if (!isWalkIn) { setCustomerSuggestionsOpen(true); setActiveCustomerSuggestion(-1) } }}
                onKeyDown={handleCustomerKeyDown}
                onChange={event => { setCustomerName(event.target.value); if (selectedCustomerId != null) setPhone(''); setSelectedCustomerId(null); setCustomerSuggestionsOpen(true); setActiveCustomerSuggestion(-1) }}
                placeholder="Search existing customer or enter a new name"
              />
              {!isWalkIn && customerName && <button type="button" className="billing-customer-clear" aria-label="Clear customer" onClick={() => { setCustomerName(''); setPhone(''); setCustomerType('RETAIL'); setSelectedCustomerId(null); setCustomerSuggestionsOpen(true); setActiveCustomerSuggestion(-1) }}><X size={15}/></button>}
              {!isWalkIn && customerSuggestionsOpen && <div id="billing-customer-suggestions" className="billing-customer-suggestions" role="listbox" aria-label="Customer suggestions">
                {customerSuggestions.length ? customerSuggestions.map((customer, index) => <button
                  type="button"
                  key={customer.id}
                  role="option"
                  aria-selected={activeCustomerSuggestion === index || selectedCustomerId === customer.id}
                  className={activeCustomerSuggestion === index ? 'active' : ''}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => selectCustomerSuggestion(customer)}
                ><span><b>{customer.name}</b><small>{customer.phone}</small></span><small>{customer.customerType || 'RETAIL'}</small></button>) : <p className="billing-customer-no-match">No matching customer. Enter a phone number to add a new customer.</p>}
              </div>}
            </div>
          </Field>
          <Field label="Phone">
            <input value={isWalkIn ? WALK_IN_PHONE : phone} disabled={isWalkIn} onChange={e => { setPhone(e.target.value); setSelectedCustomerId(null) }} placeholder="Phone number" />
          </Field>
          <Field label="Customer type">
            <select value={isWalkIn ? 'RETAIL' : customerType} disabled={isWalkIn} onChange={e => setCustomerType(e.target.value)}>
              <option value="RETAIL">RETAIL</option>
              <option value="HOTEL">HOTEL</option>
              <option value="WHOLESALE">WHOLESALE</option>
              <option value="B2B">B2B</option>
            </select>
          </Field>
          <Field label="Order date">
            <input type="datetime-local" value={orderDate} onChange={e => setOrderDate(e.target.value)} />
          </Field>
        </div>
        <label className="billing-checkbox">
          <input type="checkbox" checked={isWalkIn} onChange={e => setIsWalkIn(e.target.checked)} />
          Walk-in customer
        </label>
        {matchedCustomer && !isWalkIn && <p className="billing-hint">Existing customer: {matchedCustomer.name}. Outstanding balance: {money(matchedCustomer.outstandingBalance)}</p>}
        {isWalkIn && <p className="billing-hint">Walk-in balance is shown for this invoice only.</p>}
        {!matchedCustomer && !isWalkIn && phoneDigits && <p className="billing-hint">New customer. They will be added with this name and phone.</p>}

        <div className="billing-items-heading">
          <div>
            <h4 className="billing-section-title">Items</h4>
            <span className="billing-items-scroll-hint">Scroll to see all item details</span>
          </div>
        </div>
        {cart.length === 0
          ? <p className="billing-empty">No items yet. Click Add item to search for a product.</p>
          : <div className="table-wrap billing-items-wrap" role="region" aria-label="Order items" tabIndex={0}>
            <table className="bill-table billing-items-table">
              <thead><tr><th>#</th><th>Product</th><th><span>Unit</span></th><th><span>Qty</span></th><th>Unit price</th><th>Discount (₹)</th><th>Line total</th><th></th></tr></thead>
              <tbody>
                {rows.map(({ line, rate, total, overStock, baseQuantity, unitLabel }, index) => {
                  const priced = line.productId != null
                  const matches = activeRow === line.key && !priced ? matchesFor(line.query) : []
                  return <tr key={line.key}>
                    <td>{index + 1}</td>
                    <td className="product-cell">
                      <div className="billing-product-line">
                        <input
                          placeholder="Search by product or category"
                          title={priced ? line.name : undefined}
                          value={line.query}
                          onFocus={() => setActiveRow(line.key)}
                          onChange={e => updateLine(line.key, { query: e.target.value, productId: null })}
                        />
                        {priced && <small title={`${line.sku} · ${line.category || 'No category'} · GST ${line.gstRate}%`}>{line.sku} · {line.category || 'No category'} · GST {line.gstRate}%</small>}
                      </div>
                      {matches.length > 0 && <div className="product-dropdown">
                        {matches.map(p => <button
                          type="button"
                          key={p.id}
                          disabled={Number(p.availableStock) <= 0}
                          onMouseDown={e => e.preventDefault()}
                          onClick={() => selectProduct(line.key, p)}
                        >
                          <b>{p.name}</b>
                          <small>{p.sku} · {p.category || 'No category'} · stock {p.availableStock} {p.unit}</small>
                        </button>)}
                      </div>}
                      {showNoMatch(line, matches) && <div className="product-dropdown">
                        <p className="product-no-match">"{line.query.trim()}" doesn't exist in Products.</p>
                      </div>}
                    </td>
                    <td>
                      {priced && <div className="billing-unit-control">
                        <select aria-label={`Unit for ${line.name}`} value={line.unitId} onChange={e => updateLine(line.key, { unitId: e.target.value })}>
                          <option value="BASE">{line.baseUnit}</option>
                          {line.units.map(u => <option key={u.id} value={String(u.id)}>{u.unitName}</option>)}
                        </select>
                        <ChevronDown size={14} aria-hidden="true" />
                      </div>}
                      {priced && line.unitId !== 'BASE' && <small>{baseQuantity} {line.baseUnit}</small>}
                    </td>
                    <td>
                      {priced && <div className="qty-control">
                        <button type="button" className="icon-btn" aria-label={`Decrease quantity for ${line.name}`} onClick={() => updateLine(line.key, { quantity: Math.max(1, Number(line.quantity) - 1) })}><Minus size={14} /></button>
                        <input
                          type="number"
                          aria-label={`Quantity for ${line.name}`}
                          min="1"
                          step="1"
                          value={line.quantity}
                          onChange={e => updateLine(line.key, { quantity: e.target.value })}
                        />
                        <button type="button" className="icon-btn" aria-label={`Increase quantity for ${line.name}`} onClick={() => updateLine(line.key, { quantity: Number(line.quantity) + 1 })}><Plus size={14} /></button>
                      </div>}
                      {overStock && <small className="billing-warning">Only {line.stock} {line.baseUnit} in stock</small>}
                    </td>
                    <td>{priced ? money(rate) : '—'}</td>
                    <td>
                      {priced && <input
                        className="discount-input"
                        type="number"
                        aria-label={`Discount for ${line.name}`}
                        min="0"
                        step="0.01"
                        placeholder="0"
                        value={line.discount}
                        onChange={e => updateLine(line.key, { discount: e.target.value })}
                      />}
                    </td>
                    <td><b>{priced ? money(total) : '—'}</b></td>
                    <td><button type="button" className="icon-btn danger" onClick={() => removeLine(line.key)} aria-label="Remove item"><Trash2 size={15} /></button></td>
                  </tr>
                })}
              </tbody>
            </table>
          </div>}
        <div className="billing-items-actions">
          <button type="button" className="secondary-btn" onClick={addRow}><Plus size={15} /> Add item</button>
        </div>
        {hasZeroPrice && <p className="billing-price-hint">An item has a ₹0 selling price. Check product or extra-unit pricing, then reload Billing and reselect the product.</p>}
        <div className="billing-checkout-grid">
          <section className="billing-checkout-card billing-totals-card" aria-label="Bill totals">
            <div className="billing-checkout-heading"><div><h4>Bill summary</h4><p>{lines.length} product{lines.length === 1 ? '' : 's'}</p></div>{paymentStatus && <span className={`billing-status-chip payment-${paymentStatus.toLowerCase().replace(' ', '-')}`}>{paymentStatus}</span>}</div>
            <div className="bill-totals">
              <div><span>Discount</span><b>{money(totalDiscount)}</b></div>
              <div><span>Taxable value</span><b>{money(taxableTotal)}</b></div>
              <div><span>CGST</span><b>{money(round2(gstTotal / 2))}</b></div>
              <div><span>SGST</span><b>{money(round2(gstTotal - gstTotal / 2))}</b></div>
              <div className="grand"><span>Bill total</span><b>{money(grandTotal)}</b></div>
            </div>
          </section>
          <section className="billing-checkout-card billing-payment-card" aria-label="Payment details">
            <h4>{editing ? 'Payment' : 'Take payment'}</h4>
            {!editing ? <>
              <div className="billing-payment-fields">
                <Field label="Payment method">
                  <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
                    {paymentModes.map(mode => <option key={mode}>{mode}</option>)}
                  </select>
                </Field>
                <Field label="Amount received">
                  <input type="number" min="0" step="0.01" max={maxPaymentAmount} value={amountPaid} placeholder={money(grandTotal)} onChange={e => setAmountPaid(e.target.value)} />
                </Field>
              </div>
              {balanceAfter !== null && <p className="billing-payment-balance"><span>{isWalkIn ? 'Invoice balance after sale' : 'Customer balance after sale'}</span><b>{money(balanceAfter)}</b></p>}
              <p className="billing-hint">{!isWalkIn && matchedCustomer ? `This customer already owes ${money(customerOutstanding)}. Any amount above this bill total will go toward their existing balance.` : 'Leave amount received at 0 to record this sale as unpaid.'}</p>
            </> : <>
              <p className="billing-hint">Already paid on this order: {money(paid)}. Invoice balance: {money(Math.max(0, grandTotal - paid))}{!isWalkIn && ` · Customer outstanding before this payment: ${money(maxPaymentAmount)}`}.</p>
              <div className="billing-payment-fields">
                <Field label="Payment method">
                  <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
                    {paymentModes.map(mode => <option key={mode}>{mode}</option>)}
                  </select>
                </Field>
                <Field label="Amount received now">
                  <input type="number" min="0" step="0.01" max={maxPaymentAmount} value={amountPaid} placeholder="0.00" onChange={e => setAmountPaid(e.target.value)} />
                </Field>
              </div>
              {balanceAfter !== null && <p className="billing-payment-balance"><span>{isWalkIn ? 'Invoice balance after update' : 'Customer balance after update'}</span><b>{money(balanceAfter)}</b></p>}
            </>}
          </section>
        </div>

        {reviewing && <dialog ref={reviewDialogRef} className="billing-review-dialog" aria-labelledby="billing-review-title" onClose={() => setReviewing(false)} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.currentTarget.close() } }}>
          <div className="billing-review-header">
            <div><h2 id="billing-review-title">Review order</h2><p>Check the details before {editing ? 'saving' : 'completing the sale'}.</p></div>
            <button type="button" className="icon-btn" aria-label="Close order review" onClick={() => reviewDialogRef.current?.close()}><X size={18}/></button>
          </div>
          <div className="billing-review-content">
            <div className="billing-review-customer">
              <div><span>Customer</span><b>{isWalkIn ? WALK_IN_NAME : (matchedCustomer?.name || customerName || '—')}</b></div>
              <div><span>Phone</span><b>{isWalkIn ? 'No phone' : (phone || '—')}</b></div>
              <div><span>Order date</span><b>{orderDate.replace('T', ' ') || '—'}</b></div>
            </div>
            {stockShortages.length > 0 && <p className="billing-review-warning"><b>Stock issue:</b> {stockShortages.map(item => `${item.name} short by ${item.shortage.toFixed(3)} ${item.unit}`).join('; ')}.</p>}
            {hasZeroPrice && <p className="billing-review-warning">An item has a ₹0 selling price. Check pricing before completing the order.</p>}
            <section aria-label="Order items">
              <h3>Items <span>{lines.length}</span></h3>
              <ul className="billing-review-items">
                {lines.map(({ line, rate, discount, total, unitLabel }) => <li key={line.key}>
                  <div><b>{line.name}</b><small>{line.quantity} {unitLabel} × {money(rate)}{discount > 0 && ` · Discount ${money(discount)}`}</small></div>
                  <strong>{money(total)}</strong>
                </li>)}
              </ul>
            </section>
            <div className="billing-review-summary">
              <section aria-label="Bill summary">
                <h3>Bill summary</h3>
                <div><span>Discount</span><b>{money(totalDiscount)}</b></div>
                <div><span>Taxable value</span><b>{money(taxableTotal)}</b></div>
                <div><span>CGST</span><b>{money(round2(gstTotal / 2))}</b></div>
                <div><span>SGST</span><b>{money(round2(gstTotal - gstTotal / 2))}</b></div>
                <div className="billing-review-total"><span>Bill total</span><b>{money(grandTotal)}</b></div>
              </section>
              <section aria-label="Payment details">
                <h3>Payment</h3>
                <div><span>Method</span><b>{paymentMode}</b></div>
                {editing && <div><span>Already paid</span><b>{money(paid)}</b></div>}
                <div><span>{editing ? 'Received now' : 'Amount received'}</span><b>{money(editing ? paymentNow : paid)}</b></div>
                <div><span>Status</span><b>{paymentStatus}</b></div>
                {balanceAfter !== null && <div><span>{isWalkIn ? 'Invoice balance' : `Customer balance after ${editing ? 'update' : 'sale'}`}</span><b>{money(balanceAfter)}</b></div>}
              </section>
            </div>
          </div>
          <div className="billing-review-footer"><button type="button" className="secondary-btn" onClick={() => reviewDialogRef.current?.close()}>Back to order</button></div>
        </dialog>}

        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner">{message}</div>}

        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={() => setCart([newRow()])} disabled={saving}>Clear</button>
          <button type="button" className="secondary-btn" onClick={() => setReviewing(true)} disabled={saving || !lines.length}>Review order</button>
          <button type="button" className="primary-btn" onClick={saveOrder} disabled={saving}>{saving ? (editing ? 'Saving order…' : 'Confirming order…') : editing ? paymentNow > 0 ? 'Confirm Order & payment' : 'Confirm Order' : 'Confirm order'}</button>
        </div>
      </div>
    </div>
  </section>
}
