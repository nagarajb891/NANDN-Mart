import './Billing.css'

import { useEffect, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import Field from '../components/Field'
import { money } from '../services/format'

const paymentModes = ['CASH', 'UPI', 'CARD', 'BANK', 'OTHER']
const statuses = ['pending', 'completed']
const WALK_IN_NAME = 'Walk-in customer'
const WALK_IN_PHONE = '0000000000'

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
    baseQuantity,
    overStock: baseQuantity > line.stock
  }
}

export default function Billing() {
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [isWalkIn, setIsWalkIn] = useState(false)
  const [orderDate, setOrderDate] = useState(() => toLocalInput(new Date()))
  const [status, setStatus] = useState('pending')
  const [cart, setCart] = useState([newRow()])
  const [activeRow, setActiveRow] = useState(null)
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [amountPaid, setAmountPaid] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [view, setView] = useState('list')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [documentType, setDocumentType] = useState('tax')
  const [editing, setEditing] = useState(null)

  async function loadOrders(customerList) {
    const perCustomer = await Promise.all(customerList.map(async customer => {
      const response = await fetch(`/api/customers/${customer.id}/invoices`)
      if (!response.ok) return []
      const invoices = await response.json()
      return invoices.map(invoice => ({
        ...invoice,
        ...parseOrder(invoice),
        customerName: customer.name,
        customerPhone: customer.phone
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
      setProducts(await productResponse.json())
      await loadOrders(customerList)
    } catch (err) {
      setError(err.message)
    } finally {
      setOrdersLoading(false)
    }
  }

  function openNewOrder() {
    setError('')
    setMessage('')
    resetOrder()
    setView('new')
  }

  async function openEdit(order) {
    setError('')
    setMessage('')
    const items = order.items || []
    const missing = items.filter(item => !products.some(p => p.sku === item.sku))
    if (missing.length) {
      setError(`Cannot edit ${order.invoiceNumber}: ${missing.map(item => item.productName).join(', ')} is no longer in the product list`)
      return
    }
    const rows = await Promise.all(items.map(async item => {
      const product = products.find(p => p.sku === item.sku)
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
    setIsWalkIn(order.customerPhone === WALK_IN_PHONE)
    setOrderDate(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(order.date)
      ? order.date.replace(' ', 'T')
      : toLocalInput(new Date(order.createdAt)))
    setStatus(statuses.includes(order.orderStatus) ? order.orderStatus : 'pending')
    setCart(rows.length ? rows : [newRow()])
    setActiveRow(null)
    setAmountPaid('')
    setReviewing(false)
    setEditing(order)
    setView('new')
  }

  function openOrder(order) {
    setSelectedOrder(order)
    setView('detail')
  }

  useEffect(() => {
    loadData()
  }, [])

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
    setCart(current => current.map(line => line.key === key ? {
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
    } : line))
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
  const grandTotal = round2(lines.reduce((sum, item) => sum + item.total, 0))
  const gstTotal = round2(lines.reduce((sum, item) => sum + item.gst, 0))
  const taxableTotal = round2(grandTotal - gstTotal)
  const totalDiscount = round2(lines.reduce((sum, item) => sum + item.discount, 0))
  const hasOverStock = lines.some(item => item.overStock)
  const paid = editing ? Number(editing.paidAmount) : amountPaid === '' ? 0 : Number(amountPaid)
  const paymentStatus = !lines.length ? '' : paid >= grandTotal ? 'Paid' : paid > 0 ? 'Partially paid' : 'Unpaid'

  const phoneDigits = normalizePhone(phone)
  const matchedCustomer = isWalkIn
    ? customers.find(c => normalizePhone(c.phone) === WALK_IN_PHONE)
    : phoneDigits && customers.find(c => normalizePhone(c.phone) === phoneDigits)
  const balanceAfter = matchedCustomer && !editing
    ? round2(Number(matchedCustomer.outstandingBalance || 0) + grandTotal - paid)
    : null

  async function createCustomer() {
    const body = isWalkIn
      ? { name: WALK_IN_NAME, phone: WALK_IN_PHONE, customerType: 'RETAIL' }
      : { name: customerName.trim(), phone: phone.trim(), customerType: 'RETAIL' }
    const response = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!response.ok) throw new Error(await readError(response, 'Could not create the customer'))
    return (await response.json()).id
  }

  function resetOrder() {
    setCustomerName('')
    setPhone('')
    setIsWalkIn(false)
    setOrderDate(toLocalInput(new Date()))
    setStatus('pending')
    setCart([newRow()])
    setActiveRow(null)
    setAmountPaid('')
    setReviewing(false)
    setEditing(null)
  }

  async function saveOrder() {
    setError('')
    setMessage('')
    if (!isWalkIn && !phoneDigits) return setError('Enter the customer phone number, or tick Walk-in customer')
    if (!lines.length) return setError('Add at least one product')
    if (hasOverStock) return setError('Some quantities are more than the available stock')
    if (editing && grandTotal < paid) return setError(`Total cannot be less than the ${paid.toFixed(2)} already paid`)
    if (paid < 0 || paid > grandTotal) return setError('Amount paid must be between 0 and the bill total')
    if (!matchedCustomer && !isWalkIn && !customerName.trim()) return setError('Enter the customer name for a new customer')

    setSaving(true)
    try {
      const customerId = matchedCustomer ? matchedCustomer.id : await createCustomer()
      const items = lines.map(item => ({
        productName: item.line.name,
        sku: item.line.sku,
        unitName: item.unitLabel,
        quantity: Number(item.line.quantity),
        unitPrice: item.rate,
        discount: item.discount,
        lineTotal: item.total,
        gstRate: Number(item.line.gstRate) || 0,
        gstAmount: item.gst
      }))
      const notes = `Status: ${status}; Order date: ${orderDate.replace('T', ' ')}`
      if (editing) {
        const updateResponse = await fetch(`/api/customers/${customerId}/invoices/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: grandTotal, notes, items })
        })
        if (!updateResponse.ok) throw new Error(await readError(updateResponse, 'Could not update the order'))
        setMessage(`Order ${editing.invoiceNumber} updated.`)
        resetOrder()
        setView('list')
        await loadData()
        return
      }
      const invoiceResponse = await fetch(`/api/customers/${customerId}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: grandTotal, notes, items })
      })
      if (!invoiceResponse.ok) throw new Error(await readError(invoiceResponse, 'Could not save the order'))
      const invoice = await invoiceResponse.json()

      if (paid > 0) {
        const paymentResponse = await fetch(`/api/customers/${customerId}/payments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: paid, paymentMode, remarks: `Paid against ${invoice.invoiceNumber}` })
        })
        if (!paymentResponse.ok) {
          const reason = await readError(paymentResponse, 'payment failed')
          setError(`Order ${invoice.invoiceNumber} was saved, but the payment was not recorded: ${reason}. Record it from Payments.`)
          resetOrder()
          setView('list')
          await loadData()
          return
        }
      }

      setMessage(`Order ${invoice.invoiceNumber} saved.`)
      resetOrder()
      setView('list')
      await loadData()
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

  if (view === 'detail' && selectedOrder) {
    const order = orders.find(o => o.id === selectedOrder.id && o.customerId === selectedOrder.customerId) || selectedOrder
    const fixed = value => Number(value || 0).toFixed(2)
    const hasPayments = Number(order.paidAmount) > 0
    const totals = invoiceTotals(order.items || [])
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
              <button type="button" className={documentType === 'tax' ? 'doc-option active' : 'doc-option'} onClick={() => setDocumentType('tax')}>Tax invoice</button>
              <button type="button" className={documentType === 'bill' ? 'doc-option active' : 'doc-option'} onClick={() => setDocumentType('bill')}>Bill</button>
            </div>
            <button type="button" className="secondary-btn" onClick={() => window.print()}>Print {documentType === 'tax' ? 'tax invoice' : 'bill'}</button>
            <button type="button" className="secondary-btn" onClick={() => setView('list')}>Close</button>
          </div>
        </div>
        <div className="billing-body invoice-sheet">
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
                <div><span>Balance</span><b>{fixed(order.dueAmount)}</b></div>
              </div>
            : <p className="order-totals">
                <b>Total: {fixed(order.totalAmount)}</b> &nbsp; Paid: {fixed(order.paidAmount)} &nbsp; Balance: {fixed(order.dueAmount)} ({order.orderStatus})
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
        {message && <div className="success-banner">{message}</div>}
        {ordersLoading && !orders.length && <p className="billing-empty">Loading orders…</p>}
        {!ordersLoading && !orders.length && <p className="billing-empty">No orders yet. Click New order to create one.</p>}
        {orders.length > 0 && <div className="table-wrap">
          <table className="bill-table">
            <thead><tr><th>Order no.</th><th>Order date</th><th>Customer</th><th>Status</th><th>Total</th><th>Tax</th><th>Paid</th><th>Due</th><th>Payment</th></tr></thead>
            <tbody>
              {orders.map(order => <tr key={`${order.customerId}-${order.id}`}>
                <td><button type="button" className="order-link" onClick={() => openOrder(order)}>{order.invoiceNumber}</button></td>
                <td>{order.date}</td>
                <td><b>{order.customerName}</b><small>{order.customerPhone}</small></td>
                <td>{order.orderStatus}</td>
                <td>{money(order.totalAmount)}</td>
                <td>{money(order.taxAmount)}</td>
                <td>{money(order.paidAmount)}</td>
                <td>{money(order.dueAmount)}</td>
                <td>{order.status}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </div>
    </div>
  </section>

  return <section className="content billing-page">
    <div className="panel">
      <div className="panel-title billing-list-title">
        <h3>{editing ? `Edit order ${editing.invoiceNumber}` : 'New order'}</h3>
        <button type="button" className="secondary-btn" onClick={() => setView('list')} disabled={saving}>Back to orders</button>
      </div>
      <div className="billing-body">
        <div className="billing-info-grid">
          <Field label="Customer name">
            <input value={isWalkIn ? WALK_IN_NAME : customerName} disabled={isWalkIn} onChange={e => setCustomerName(e.target.value)} placeholder="Customer name" />
          </Field>
          <Field label="Phone">
            <input value={isWalkIn ? WALK_IN_PHONE : phone} disabled={isWalkIn} onChange={e => setPhone(e.target.value)} placeholder="Phone number" />
          </Field>
          <Field label="Order date">
            <input type="datetime-local" value={orderDate} onChange={e => setOrderDate(e.target.value)} />
          </Field>
          <Field label="Status">
            <select value={status} onChange={e => setStatus(e.target.value)}>
              {statuses.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <label className="billing-checkbox">
          <input type="checkbox" checked={isWalkIn} onChange={e => setIsWalkIn(e.target.checked)} />
          Walk-in customer
        </label>
        {matchedCustomer && <p className="billing-hint">Existing customer: {matchedCustomer.name}. Outstanding balance: {money(matchedCustomer.outstandingBalance)}</p>}
        {!matchedCustomer && !isWalkIn && phoneDigits && <p className="billing-hint">New customer. They will be added with this name and phone.</p>}

        <h4 className="billing-section-title">Items</h4>
        {cart.length === 0
          ? <p className="billing-empty">No items yet. Click Add item to search for a product.</p>
          : <div className="table-wrap">
            <table className="bill-table">
              <thead><tr><th>#</th><th>Product</th><th>Unit</th><th>Qty</th><th>Unit price</th><th>Discount (₹)</th><th>Line total</th><th></th></tr></thead>
              <tbody>
                {rows.map(({ line, rate, total, overStock, baseQuantity, unitLabel }, index) => {
                  const priced = line.productId != null
                  const matches = activeRow === line.key && !priced ? matchesFor(line.query) : []
                  return <tr key={line.key}>
                    <td>{index + 1}</td>
                    <td className="product-cell">
                      <input
                        placeholder="Search by product or category"
                        value={line.query}
                        onFocus={() => setActiveRow(line.key)}
                        onChange={e => updateLine(line.key, { query: e.target.value, productId: null })}
                      />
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
                      {priced && <small>{line.sku} · {line.category || 'No category'} · GST {line.gstRate}%</small>}
                    </td>
                    <td>
                      {priced && <select value={line.unitId} onChange={e => updateLine(line.key, { unitId: e.target.value })}>
                        <option value="BASE">{line.baseUnit}</option>
                        {line.units.map(u => <option key={u.id} value={String(u.id)}>{u.unitName}</option>)}
                      </select>}
                      {priced && line.unitId !== 'BASE' && <small>{baseQuantity} {line.baseUnit}</small>}
                    </td>
                    <td>
                      {priced && <div className="qty-control">
                        <button type="button" className="icon-btn" onClick={() => updateLine(line.key, { quantity: Math.max(1, Number(line.quantity) - 1) })}><Minus size={14} /></button>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={line.quantity}
                          onChange={e => updateLine(line.key, { quantity: e.target.value })}
                        />
                        <button type="button" className="icon-btn" onClick={() => updateLine(line.key, { quantity: Number(line.quantity) + 1 })}><Plus size={14} /></button>
                      </div>}
                      {overStock && <small className="billing-warning">Only {line.stock} {line.baseUnit} in stock</small>}
                    </td>
                    <td>{priced ? money(rate) : '—'}</td>
                    <td>
                      {priced && <input
                        className="discount-input"
                        type="number"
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
        <div className="billing-filters">
          <button type="button" className="secondary-btn" onClick={addRow}><Plus size={15} /> Add item</button>
        </div>

        <h4 className="billing-section-title">Summary</h4>
        <p className="billing-summary-line">Products: <b>{lines.length}</b> &nbsp; Total: <b>{money(grandTotal)}</b> {paymentStatus && <>&nbsp; Payment status: <b>{paymentStatus}</b></>}</p>
        <div className="bill-totals">
          <div><span>Discount</span><b>{money(totalDiscount)}</b></div>
          <div><span>Taxable value</span><b>{money(taxableTotal)}</b></div>
          <div><span>CGST</span><b>{money(round2(gstTotal / 2))}</b></div>
          <div><span>SGST</span><b>{money(round2(gstTotal - gstTotal / 2))}</b></div>
          <div className="grand"><span>Bill total</span><b>{money(grandTotal)}</b></div>
        </div>

        {!editing && <div className="form-grid">
          <Field label="Payment mode">
            <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
              {paymentModes.map(mode => <option key={mode}>{mode}</option>)}
            </select>
          </Field>
          <Field label="Amount paid now">
            <input type="number" min="0" step="0.01" value={amountPaid} placeholder="0" onChange={e => setAmountPaid(e.target.value)} />
          </Field>
        </div>
        }
        {balanceAfter !== null && <p className="billing-hint">Balance after this order: {money(balanceAfter)}</p>}
        {editing && <p className="billing-hint">Already paid on this order: {money(paid)}. Payments are recorded from the Payments page.</p>}

        {reviewing && <div className="billing-review">
          <h4>Review order</h4>
          <p>{isWalkIn ? WALK_IN_NAME : (matchedCustomer?.name || customerName || '—')} · {isWalkIn ? 'No phone' : (phone || '—')}</p>
          <p>{status} · {orderDate.replace('T', ' ')}</p>
          <ul>
            {lines.map(({ line, total, unitLabel }) => <li key={line.key}>
              {line.name} · {line.quantity} {unitLabel} · {money(total)}
            </li>)}
          </ul>
          <p><b>Total {money(grandTotal)}</b></p>
        </div>}

        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner">{message}</div>}

        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={() => setCart([newRow()])} disabled={saving}>Clear</button>
          <button type="button" className="secondary-btn" onClick={() => setReviewing(r => !r)} disabled={saving || !lines.length}>{reviewing ? 'Hide review' : 'Review order'}</button>
          <button type="button" className="primary-btn" onClick={saveOrder} disabled={saving}>{saving ? 'Saving…' : editing ? 'Update order' : 'Save order'}</button>
        </div>
      </div>
    </div>
  </section>
}
