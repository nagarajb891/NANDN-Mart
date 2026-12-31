import './Payments.css'

import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

const channelLabels = { CASH: 'Cash', ONLINE: 'Online', OTHER: 'Other' }

function money(value) {
  return Number(value || 0).toFixed(2)
}

export default function Payments() {
  const [payments, setPayments] = useState([])
  const [customers, setCustomers] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [channel, setChannel] = useState('ALL')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function loadCustomers() {
    try {
      const [activeResponse, inactiveResponse] = await Promise.all([
        fetch('/api/customers'),
        fetch('/api/customers/inactive')
      ])

      if (!activeResponse.ok || !inactiveResponse.ok) {
        throw new Error('Unable to load customers')
      }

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

  useEffect(() => {
    loadCustomers()
  }, [])

  useEffect(() => {
    loadPayments()
  }, [customerId, from, to])

  const visible = payments.filter(payment => channel === 'ALL' || payment.channel === channel)
  const totalFor = channelName => visible
    .filter(payment => channelName === 'ALL' || payment.channel === channelName)
    .reduce((sum, payment) => sum + Number(payment.amount), 0)

  return (
    <div className="payments-page">
      <div className="payments-toolbar">
        <div className="payments-filters">
          <select value={customerId} onChange={event => setCustomerId(event.target.value)} aria-label="Customer">
            <option value="">All customers</option>
            {customers.map(customer => (
              <option key={customer.id} value={customer.id}>
                {customer.name}{customer.active ? '' : ' (inactive)'}
              </option>
            ))}
          </select>

          <input type="date" value={from} onChange={event => setFrom(event.target.value)} aria-label="From date" />
          <input type="date" value={to} onChange={event => setTo(event.target.value)} aria-label="To date" />

          <select value={channel} onChange={event => setChannel(event.target.value)} aria-label="Channel">
            <option value="ALL">Cash and online</option>
            <option value="CASH">Cash only</option>
            <option value="ONLINE">Online only</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        <button type="button" className="secondary-btn" onClick={loadPayments} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="payment-summary">
        <div className="summary-card">
          <span>Total collected</span>
          <strong>₹{money(totalFor('ALL'))}</strong>
        </div>
        <div className="summary-card">
          <span>Cash</span>
          <strong>₹{money(totalFor('CASH'))}</strong>
        </div>
        <div className="summary-card">
          <span>Online</span>
          <strong>₹{money(totalFor('ONLINE'))}</strong>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Channel</th>
              <th>Mode</th>
              <th>Reference</th>
              <th>Settled invoices</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8">Loading payments...</td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan="8">No payments found for these filters.</td>
              </tr>
            ) : (
              visible.map(payment => (
                <tr key={payment.id}>
                  <td>{new Date(payment.createdAt).toLocaleString()}</td>
                  <td>{payment.customerName}</td>
                  <td>₹{money(payment.amount)}</td>
                  <td>
                    <span className={`channel-badge channel-${payment.channel.toLowerCase()}`}>
                      {channelLabels[payment.channel] || payment.channel}
                    </span>
                  </td>
                  <td>{payment.paymentMode || '-'}</td>
                  <td>{payment.reference || '-'}</td>
                  <td>{payment.allocation || '-'}</td>
                  <td>{payment.remarks || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
