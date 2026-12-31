import './Payments.css'

import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'

const channelLabels = { CASH: 'Cash', ONLINE: 'Online', OTHER: 'Other' }
const paymentModes = ['CASH', 'UPI', 'CARD', 'BANK', 'OTHER']
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const money = value => currency.format(Number(value || 0))

export default function Payments() {
  const [payments, setPayments] = useState([])
  const [customers, setCustomers] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [channel, setChannel] = useState('ALL')
  const [paymentCustomerId, setPaymentCustomerId] = useState('')
  const [paymentCustomerQuery, setPaymentCustomerQuery] = useState('')
  const [customerSuggestionsOpen, setCustomerSuggestionsOpen] = useState(false)
  const [activeCustomerSuggestion, setActiveCustomerSuggestion] = useState(-1)
  const paymentCustomerFieldRef = useRef(null)
  const [amount, setAmount] = useState('')
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [reference, setReference] = useState('')
  const [remarks, setRemarks] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [paymentSaved, setPaymentSaved] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadCustomers() {
    try {
      const [activeResponse, inactiveResponse] = await Promise.all([
        fetch('/api/customers'),
        fetch('/api/customers/inactive')
      ])
      if (!activeResponse.ok || !inactiveResponse.ok) throw new Error('Unable to load customers')
      const all = [...await activeResponse.json(), ...await inactiveResponse.json()]
      setCustomers(all.sort((a, b) => a.name.localeCompare(b.name)))
    } catch (err) {
      setError(err.message || 'Error loading customers')
    }
  }

  async function loadPayments() {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (customerId) params.set('customerId', customerId)
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    try {
      const response = await fetch(`/api/customers/payments?${params.toString()}`)
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to load payments')
      }
      setPayments(await response.json())
    } catch (err) {
      setError(err.message || 'Error loading payments')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadCustomers() }, [])
  useEffect(() => { loadPayments() }, [customerId, from, to])

  useEffect(() => {
    if (!customerSuggestionsOpen) return undefined
    function closeSuggestions(event) {
      if (!paymentCustomerFieldRef.current?.contains(event.target)) setCustomerSuggestionsOpen(false)
    }
    document.addEventListener('mousedown', closeSuggestions)
    return () => document.removeEventListener('mousedown', closeSuggestions)
  }, [customerSuggestionsOpen])

  const selectedCustomer = customers.find(customer => String(customer.id) === paymentCustomerId)
  const customerSuggestions = customers.filter(customer => customer.active && (() => {
    const query = paymentCustomerQuery.trim().toLocaleLowerCase()
    return !query || [customer.name, customer.phone].some(value => String(value || '').toLocaleLowerCase().includes(query))
  })()).slice(0, 8)
  const visible = payments.filter(payment => channel === 'ALL' || payment.channel === channel)
  const totalFor = channelName => visible
    .filter(payment => channelName === 'ALL' || payment.channel === channelName)
    .reduce((sum, payment) => sum + Number(payment.amount), 0)

  async function recordPayment(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setPaymentSaved(false)
    if (!paymentCustomerId) return setError('Select a customer first')
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) return setError('Enter a payment amount greater than zero')
    if (value > Number(selectedCustomer?.outstandingBalance || 0)) return setError('Payment cannot exceed the customer outstanding balance')

    setSaving(true)
    try {
      const response = await fetch(`/api/customers/${paymentCustomerId}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: value, paymentMode, reference: reference.trim(), remarks: remarks.trim() })
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Could not record payment')
      }
      setMessage(`Payment of ${money(value)} recorded for ${selectedCustomer?.name}.`)
      setPaymentSaved(true)
      await Promise.all([loadCustomers(), loadPayments()])
    } catch (err) {
      setError(err.message || 'Could not record payment')
    } finally {
      setSaving(false)
    }
  }

  function choosePaymentCustomer(customer) {
    setPaymentCustomerId(String(customer.id))
    setPaymentCustomerQuery(customer.name)
    setPaymentSaved(false)
    setCustomerSuggestionsOpen(false)
    setActiveCustomerSuggestion(-1)
  }

  function handlePaymentCustomerKeyDown(event) {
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
      choosePaymentCustomer(customerSuggestions[Math.max(activeCustomerSuggestion, 0)])
    }
  }

  return <section className="content payments-page">
    <div className="payments-heading">
      <div><h2>Payments</h2><p>Record customer payments and review collected amounts.</p></div>
      <button type="button" className="secondary-btn" onClick={() => { loadCustomers(); loadPayments() }} disabled={loading || saving}><RefreshCw size={15} /> Refresh</button>
    </div>

    {error && <div className="payments-message error-message">{error}</div>}
    {message && <div className="payments-message success-message">{message}</div>}

    <form className="payment-entry-card" onSubmit={recordPayment}>
      <div className="payment-card-heading"><div><h3>Record a payment</h3><p>Apply a payment to the customer’s oldest outstanding orders.</p></div></div>
      <div className="payment-entry-grid">
        <div className="payment-field payment-customer-field" ref={paymentCustomerFieldRef}><label htmlFor="payment-customer-search">Customer</label><input id="payment-customer-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded={customerSuggestionsOpen} aria-controls="payment-customer-suggestions" value={selectedCustomer ? paymentCustomerQuery || selectedCustomer.name : paymentCustomerQuery} onFocus={() => { setCustomerSuggestionsOpen(true); setActiveCustomerSuggestion(-1) }} onKeyDown={handlePaymentCustomerKeyDown} onChange={event => { setPaymentCustomerQuery(event.target.value); setPaymentCustomerId(''); setPaymentSaved(false); setCustomerSuggestionsOpen(true); setActiveCustomerSuggestion(-1) }} placeholder="Type a customer name or phone" autoComplete="off" />{customerSuggestionsOpen && <div id="payment-customer-suggestions" className="payment-customer-suggestions" role="listbox">{customerSuggestions.length ? customerSuggestions.map((customer, index) => <button type="button" role="option" aria-selected={index === activeCustomerSuggestion} className={index === activeCustomerSuggestion ? 'active' : ''} key={customer.id} onClick={() => choosePaymentCustomer(customer)}><span><b>{customer.name}</b><small>{customer.phone}</small></span><strong>{money(customer.outstandingBalance)}</strong></button>) : <div className="payment-no-customer-match">No matching customers found.</div>}</div>}</div>
        <label className="payment-field"><span>Amount received</span><input type="number" min="0.01" step="0.01" value={amount} onChange={event => { setAmount(event.target.value); setPaymentSaved(false) }} placeholder="0.00" required /></label>
        <label className="payment-field"><span>Payment method</span><select value={paymentMode} onChange={event => { setPaymentMode(event.target.value); setPaymentSaved(false) }}>{paymentModes.map(mode => <option value={mode} key={mode}>{mode}</option>)}</select></label>
        <label className="payment-field"><span>Reference (optional)</span><input value={reference} onChange={event => { setReference(event.target.value); setPaymentSaved(false) }} maxLength="100" placeholder="Transaction or receipt reference" /></label>
        <label className="payment-field payment-remarks-field"><span>Remarks (optional)</span><input value={remarks} onChange={event => { setRemarks(event.target.value); setPaymentSaved(false) }} maxLength="300" placeholder="Add a note" /></label>
        <div className="payment-submit-wrap"><button type="submit" className="primary-btn" disabled={saving || paymentSaved || !selectedCustomer || !Number(selectedCustomer.outstandingBalance)}>{saving ? 'Saving payment…' : paymentSaved ? 'Payment recorded' : 'Record payment'}</button></div>
      </div>
      {selectedCustomer && <div className="payment-customer-balance"><span>Customer remaining balance</span><b>{money(selectedCustomer.outstandingBalance)}</b></div>}
    </form>

    <div className="payment-summary">
      <div className="summary-card"><span>Total collected</span><strong>{money(totalFor('ALL'))}</strong></div>
      <div className="summary-card"><span>Cash</span><strong>{money(totalFor('CASH'))}</strong></div>
      <div className="summary-card"><span>Online</span><strong>{money(totalFor('ONLINE'))}</strong></div>
    </div>

    <section className="payment-history-card">
      <div className="payment-history-heading"><div><h3>Payment history</h3><p>{visible.length} payment{visible.length === 1 ? '' : 's'}</p></div></div>
      <div className="payments-toolbar">
        <div className="payments-filters">
          <label><span>Customer</span><select value={customerId} onChange={event => setCustomerId(event.target.value)}><option value="">All customers</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}{customer.active ? '' : ' (inactive)'}</option>)}</select></label>
          <label><span>From</span><input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
          <label><span>To</span><input type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
          <label><span>Method</span><select value={channel} onChange={event => setChannel(event.target.value)}><option value="ALL">All methods</option><option value="CASH">Cash</option><option value="ONLINE">Online</option><option value="OTHER">Other</option></select></label>
        </div>
      </div>
      <div className="payments-table-wrap"><table className="payments-table">
        <thead><tr><th>Date</th><th>Customer</th><th>Amount</th><th>Channel</th><th>Method</th><th>Reference</th><th>Settled invoices</th><th>Remarks</th></tr></thead>
        <tbody>{loading ? <tr><td colSpan="8" className="payments-empty">Loading payments…</td></tr> : visible.length === 0 ? <tr><td colSpan="8" className="payments-empty">No payments found for these filters.</td></tr> : visible.map(payment => <tr key={payment.id}>
          <td>{new Date(payment.createdAt).toLocaleString('en-IN')}</td><td><b>{payment.customerName}</b></td><td><strong>{money(payment.amount)}</strong></td>
          <td><span className={`channel-badge channel-${payment.channel.toLowerCase()}`}>{channelLabels[payment.channel] || payment.channel}</span></td>
          <td>{payment.paymentMode || '—'}</td><td>{payment.reference || '—'}</td><td>{payment.allocation || '—'}</td><td>{payment.remarks || '—'}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </section>
}
