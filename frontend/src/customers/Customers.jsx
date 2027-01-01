import './Customers.css'

import { useEffect, useRef, useState } from 'react'
import { Plus, Search, Edit, Trash2, X, Users, RefreshCw, RotateCcw, Wallet, BookOpen } from 'lucide-react'

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  gstin: '',
  customerType: 'RETAIL',
  address: '',
  city: '',
  state: '',
  pincode: '',
  creditLimit: '',
  openingBalance: ''
}

const emptyPayment = {
  amount: '',
  paymentMode: 'CASH',
  reference: '',
  remarks: ''
}

const emptyInvoice = {
  amount: '',
  notes: ''
}

const customerTypes = ['RETAIL', 'HOTEL', 'WHOLESALE', 'B2B']
const paymentModes = ['CASH', 'UPI', 'CARD', 'BANK', 'OTHER']

function money(value) {
  return Number(value || 0).toFixed(2)
}

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const [selectedSearchCustomerId, setSelectedSearchCustomerId] = useState(null)
  const searchAreaRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const [ledgerCustomer, setLedgerCustomer] = useState(null)
  const [ledgerEntries, setLedgerEntries] = useState([])
  const [invoiceList, setInvoiceList] = useState([])
  const [paymentForm, setPaymentForm] = useState(emptyPayment)
  const [paymentError, setPaymentError] = useState('')
  const [invoiceForm, setInvoiceForm] = useState(emptyInvoice)
  const [invoiceError, setInvoiceError] = useState('')

  async function loadCustomers(inactive = false) {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(inactive ? '/api/customers/inactive' : '/api/customers')

      if (!response.ok) {
        throw new Error('Unable to load customers')
      }

      setCustomers(await response.json())
    } catch (err) {
      setError(err.message || 'Error loading customers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  useEffect(() => {
    if (!searchOpen) return undefined
    function closeOnOutsideClick(event) {
      if (!searchAreaRef.current?.contains(event.target)) setSearchOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [searchOpen])

  useEffect(() => {
    if (!success) return undefined

    const timer = setTimeout(() => setSuccess(''), 4000)
    return () => clearTimeout(timer)
  }, [success])

  function openAddForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(customer) {
    setEditingId(customer.id)
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      gstin: customer.gstin || '',
      customerType: customer.customerType || 'RETAIL',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      pincode: customer.pincode || '',
      creditLimit: customer.creditLimit ?? '',
      openingBalance: ''
    })
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  function buildPayload() {
    const trimmed = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
    )

    return {
      ...trimmed,
      creditLimit: trimmed.creditLimit === '' ? null : Number(trimmed.creditLimit),
      // Opening balance is only accepted when creating a customer.
      openingBalance: editingId || trimmed.openingBalance === '' ? null : Number(trimmed.openingBalance)
    }
  }

  async function saveCustomer(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!form.name.trim()) {
      setError('Customer name is required')
      return
    }

    if (!form.phone.trim()) {
      setError('Phone number is required')
      return
    }

    try {
      const response = await fetch(editingId ? `/api/customers/${editingId}` : '/api/customers', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload())
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to save customer')
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingId(null)
      setSuccess(editingId ? 'Customer updated successfully' : 'Customer added successfully')
      await loadCustomers(showInactive)
    } catch (err) {
      setError(err.message || 'Error saving customer')
    }
  }

  async function deactivateCustomer(customer) {
    if (!window.confirm(`Are you sure you want to deactivate ${customer.name}?`)) return

    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/customers/${customer.id}`, { method: 'DELETE' })

      if (!response.ok) {
        throw new Error('Unable to deactivate customer')
      }

      setSuccess('Customer deactivated successfully')
      await loadCustomers(showInactive)
    } catch (err) {
      setError(err.message || 'Error deactivating customer')
    }
  }

  async function activateCustomer(customer) {
    if (!window.confirm(`Are you sure you want to activate ${customer.name}?`)) return

    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/customers/${customer.id}/activate`, { method: 'PUT' })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to activate customer')
      }

      setSuccess('Customer activated successfully')
      await loadCustomers(showInactive)
    } catch (err) {
      setError(err.message || 'Error activating customer')
    }
  }

  async function toggleInactive() {
    const next = !showInactive
    setShowInactive(next)
    await loadCustomers(next)
  }

  async function openLedger(customer) {
    setLedgerCustomer(customer)
    setLedgerEntries([])
    setInvoiceList([])
    setPaymentForm(emptyPayment)
    setInvoiceForm(emptyInvoice)
    setPaymentError('')
    setInvoiceError('')

    try {
      const [ledgerResponse, invoiceResponse] = await Promise.all([
        fetch(`/api/customers/${customer.id}/ledger`),
        fetch(`/api/customers/${customer.id}/invoices`)
      ])

      if (!ledgerResponse.ok || !invoiceResponse.ok) {
        throw new Error('Unable to load ledger')
      }

      setLedgerEntries(await ledgerResponse.json())
      setInvoiceList(await invoiceResponse.json())
    } catch (err) {
      setPaymentError(err.message || 'Error loading ledger')
    }
  }

  async function createInvoice(event) {
    event.preventDefault()
    setInvoiceError('')

    if (!invoiceForm.amount || Number(invoiceForm.amount) <= 0) {
      setInvoiceError('Enter an invoice amount greater than zero')
      return
    }

    try {
      const response = await fetch(`/api/customers/${ledgerCustomer.id}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(invoiceForm.amount),
          notes: invoiceForm.notes.trim()
        })
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to create invoice')
      }

      const created = await response.json()
      setSuccess(`Invoice ${created.invoiceNumber} created`)
      await openLedger(ledgerCustomer)
      await loadCustomers(showInactive)
    } catch (err) {
      setInvoiceError(err.message || 'Error creating invoice')
    }
  }

  async function recordPayment(event) {
    event.preventDefault()
    setPaymentError('')

    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
      setPaymentError('Enter a payment amount greater than zero')
      return
    }

    try {
      const response = await fetch(`/api/customers/${ledgerCustomer.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(paymentForm.amount),
          paymentMode: paymentForm.paymentMode,
          reference: paymentForm.reference.trim(),
          remarks: paymentForm.remarks.trim()
        })
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to record payment')
      }

      const updated = await response.json()
      setLedgerCustomer(updated)
      setPaymentForm(emptyPayment)
      setSuccess('Payment recorded successfully')
      await openLedger(updated)
      await loadCustomers(showInactive)
    } catch (err) {
      setPaymentError(err.message || 'Error recording payment')
    }
  }

  const matchingSuggestions = customers.filter(customer => {
    const text = search.trim().toLocaleLowerCase()
    if (!text) return true

    return (
      (customer.name || '').toLocaleLowerCase().includes(text) ||
      (customer.phone || '').toLocaleLowerCase().includes(text) ||
      (customer.email || '').toLocaleLowerCase().includes(text) ||
      (customer.gstin || '').toLocaleLowerCase().includes(text) ||
      (customer.city || '').toLocaleLowerCase().includes(text) ||
      (customer.customerType || '').toLocaleLowerCase().includes(text)
    )
  })
  const filteredCustomers = selectedSearchCustomerId != null
    ? customers.filter(customer => customer.id === selectedSearchCustomerId)
    : matchingSuggestions

  function chooseCustomerSuggestion(customer) {
    setSearch(customer.name || customer.phone || '')
    setSelectedSearchCustomerId(customer.id)
    setSearchOpen(false)
    setActiveSuggestion(-1)
  }

  function handleSearchKeyDown(event) {
    if (event.key === 'Escape') {
      setSearchOpen(false)
      setActiveSuggestion(-1)
      return
    }
    if (event.key === 'ArrowDown' && matchingSuggestions.length) {
      event.preventDefault()
      setSearchOpen(true)
      setActiveSuggestion(current => (current + 1) % matchingSuggestions.length)
    } else if (event.key === 'ArrowUp' && matchingSuggestions.length) {
      event.preventDefault()
      setSearchOpen(true)
      setActiveSuggestion(current => current <= 0 ? matchingSuggestions.length - 1 : current - 1)
    } else if (event.key === 'Enter' && searchOpen && matchingSuggestions.length) {
      event.preventDefault()
      chooseCustomerSuggestion(matchingSuggestions[Math.max(activeSuggestion, 0)])
    }
  }

  const totalOutstanding = filteredCustomers.reduce(
    (sum, customer) => sum + Number(customer.outstandingBalance || 0),
    0
  )

  return (
    <div className="content page-container">
      <div className="page-header">
        <button className="primary-btn" onClick={openAddForm}>
          <Plus size={17} />
          Add Customer
        </button>
      </div>

      {error && !showForm && !ledgerCustomer && (
        <div className="error-message">{error}</div>
      )}

      {success && (
        <div className="success-message">{success}</div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Users size={22} />
          </div>
          <div>
            <p>{showInactive ? 'Inactive Customers' : 'Active Customers'}</p>
            <h3>{customers.length}</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Wallet size={22} />
          </div>
          <div>
            <p>Total Outstanding</p>
            <h3>₹{money(totalOutstanding)}</h3>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Customer Directory</h3>
            <p>View customers, balances and payments.</p>
          </div>
        </div>

        <div className="customer-toolbar">
          <div className="customer-search-area" ref={searchAreaRef}>
            <div className="search-box">
              <Search size={17} />
              <input
                type="text"
                role="combobox"
                aria-label="Search customers"
                aria-expanded={searchOpen}
                aria-controls="customer-search-suggestions"
                aria-autocomplete="list"
                placeholder="Search by name, phone, email, GSTIN, city or type..."
                value={search}
                onFocus={() => { setSearchOpen(true); setActiveSuggestion(-1) }}
                onKeyDown={handleSearchKeyDown}
                onChange={event => { setSearch(event.target.value); setSelectedSearchCustomerId(null); setSearchOpen(true); setActiveSuggestion(-1) }}
              />
              {search && <button type="button" className="customer-search-clear" aria-label="Clear customer search" onClick={() => { setSearch(''); setSelectedSearchCustomerId(null); setSearchOpen(true); setActiveSuggestion(-1) }}><X size={15}/></button>}
            </div>
            {searchOpen && <div id="customer-search-suggestions" className="customer-suggestions" role="listbox" aria-label="Available customers">
              {matchingSuggestions.length ? matchingSuggestions.map((customer, index) => <button
                type="button"
                key={customer.id}
                role="option"
                aria-selected={activeSuggestion === index || selectedSearchCustomerId === customer.id}
                className={activeSuggestion === index ? 'active' : ''}
                onMouseDown={event => event.preventDefault()}
                onClick={() => chooseCustomerSuggestion(customer)}
              >
                <span><b>{customer.name}</b><small>{customer.phone}</small></span>
                <small>{customer.customerType || 'RETAIL'}{customer.city ? ` · ${customer.city}` : ''}</small>
              </button>) : <p className="customer-suggestions-empty">No matching customers found.</p>}
            </div>}
          </div>

          <div className="customer-toolbar-actions">
            <button className="secondary-btn" onClick={() => loadCustomers(showInactive)} disabled={loading}>
              <RefreshCw size={15} />
              Refresh
            </button>

            <button className="secondary-btn" onClick={toggleInactive} disabled={loading}>
              {showInactive ? 'Show active customers' : 'Show inactive customers'}
            </button>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Phone</th>
                <th>Type</th>
                <th>City</th>
                <th>GSTIN</th>
                <th>Credit Limit</th>
                <th>Outstanding</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8">Loading customers...</td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    {showInactive ? 'No inactive customers found.' : 'No customers found.'}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map(customer => (
                  <tr key={customer.id}>
                    <td><strong>{customer.name}</strong></td>
                    <td>{customer.phone}</td>
                    <td>{customer.customerType}</td>
                    <td>{customer.city || '-'}</td>
                    <td>{customer.gstin || '-'}</td>
                    <td>{customer.creditLimit != null ? `₹${money(customer.creditLimit)}` : '-'}</td>
                    <td className={Number(customer.outstandingBalance) > 0 ? 'balance-due' : ''}>
                      ₹{money(customer.outstandingBalance)}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button className="icon-btn" title="Ledger and payments" onClick={() => openLedger(customer)}>
                          <BookOpen size={16} />
                        </button>

                        <button className="icon-btn" title="Edit customer" onClick={() => openEditForm(customer)}>
                          <Edit size={16} />
                        </button>

                        {showInactive ? (
                          <button className="icon-btn" title="Activate customer" onClick={() => activateCustomer(customer)}>
                            <RotateCcw size={16} />
                          </button>
                        ) : (
                          <button className="icon-btn danger" title="Deactivate customer" onClick={() => deactivateCustomer(customer)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h3>{editingId ? 'Edit Customer' : 'Add New Customer'}</h3>
                <p>Enter customer details below.</p>
              </div>

              <button className="icon-btn" type="button" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveCustomer}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Customer Name *</label>
                  <input name="name" value={form.name} onChange={handleChange} maxLength={150} required />
                </div>

                <div className="form-group">
                  <label>Phone Number *</label>
                  <input name="phone" value={form.phone} onChange={handleChange} maxLength={20} required />
                </div>

                <div className="form-group">
                  <label>Customer Type</label>
                  <select name="customerType" value={form.customerType} onChange={handleChange}>
                    {customerTypes.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <input type="email" name="email" value={form.email} onChange={handleChange} maxLength={150} />
                </div>

                <div className="form-group">
                  <label>GSTIN</label>
                  <input name="gstin" value={form.gstin} onChange={handleChange} maxLength={15} />
                </div>

                <div className="form-group">
                  <label>Credit Limit (₹)</label>
                  <input type="number" min="0" step="0.01" name="creditLimit" value={form.creditLimit} onChange={handleChange} />
                </div>

                {!editingId && (
                  <div className="form-group">
                    <label>Opening Balance (₹)</label>
                    <input type="number" min="0" step="0.01" name="openingBalance" value={form.openingBalance} onChange={handleChange} />
                  </div>
                )}

                <div className="form-group">
                  <label>City</label>
                  <input name="city" value={form.city} onChange={handleChange} maxLength={100} />
                </div>

                <div className="form-group">
                  <label>State</label>
                  <input name="state" value={form.state} onChange={handleChange} maxLength={100} />
                </div>

                <div className="form-group">
                  <label>Pincode</label>
                  <input name="pincode" value={form.pincode} onChange={handleChange} maxLength={6} />
                </div>

                <div className="form-group full-width">
                  <label>Address</label>
                  <textarea name="address" value={form.address} onChange={handleChange} maxLength={500} rows="3" />
                </div>
              </div>

              {error && <div className="error-message">{error}</div>}

              <div className="modal-footer">
                <button type="button" className="secondary-btn" onClick={() => setShowForm(false)}>
                  Cancel
                </button>

                <button type="submit" className="primary-btn">
                  {editingId ? 'Update Customer' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ledgerCustomer && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h3>{ledgerCustomer.name}</h3>
                <p>
                  Outstanding: <strong className={Number(ledgerCustomer.outstandingBalance) > 0 ? 'balance-due' : ''}>
                    ₹{money(ledgerCustomer.outstandingBalance)}
                  </strong>
                </p>
              </div>

              <button className="icon-btn" type="button" onClick={() => setLedgerCustomer(null)}>
                <X size={19} />
              </button>
            </div>

            <div className="ledger-section-title">Invoices</div>
            <form onSubmit={createInvoice} className="invoice-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Invoice Amount (₹) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={invoiceForm.amount}
                    onChange={event => setInvoiceForm({ ...invoiceForm, amount: event.target.value })}
                    disabled={!ledgerCustomer.active}
                  />
                </div>

                <div className="form-group">
                  <label>Notes</label>
                  <input
                    value={invoiceForm.notes}
                    onChange={event => setInvoiceForm({ ...invoiceForm, notes: event.target.value })}
                    maxLength={300}
                  />
                </div>
              </div>

              {invoiceError && <div className="error-message">{invoiceError}</div>}

              <div className="modal-footer">
                <button type="submit" className="primary-btn" disabled={!ledgerCustomer.active}>
                  Create Invoice
                </button>
              </div>
            </form>

            <div className="table-wrapper ledger-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceList.length === 0 ? (
                    <tr>
                      <td colSpan="6">No invoices yet.</td>
                    </tr>
                  ) : (
                    invoiceList.map(invoice => (
                      <tr key={invoice.id}>
                        <td>{invoice.invoiceNumber}</td>
                        <td>{new Date(invoice.createdAt).toLocaleString()}</td>
                        <td>₹{money(invoice.totalAmount)}</td>
                        <td>₹{money(invoice.paidAmount)}</td>
                        <td className={Number(invoice.dueAmount) > 0 ? 'balance-due' : ''}>₹{money(invoice.dueAmount)}</td>
                        <td>{invoice.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form onSubmit={recordPayment}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Payment Amount (₹) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={event => setPaymentForm({ ...paymentForm, amount: event.target.value })}
                    disabled={!ledgerCustomer.active}
                  />
                </div>

                <div className="form-group">
                  <label>Payment Mode</label>
                  <select
                    value={paymentForm.paymentMode}
                    onChange={event => setPaymentForm({ ...paymentForm, paymentMode: event.target.value })}
                  >
                    {paymentModes.map(mode => (
                      <option key={mode} value={mode}>{mode}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Reference</label>
                  <input
                    value={paymentForm.reference}
                    onChange={event => setPaymentForm({ ...paymentForm, reference: event.target.value })}
                    maxLength={100}
                  />
                </div>

                <div className="form-group">
                  <label>Remarks</label>
                  <input
                    value={paymentForm.remarks}
                    onChange={event => setPaymentForm({ ...paymentForm, remarks: event.target.value })}
                    maxLength={300}
                  />
                </div>
              </div>

              {paymentError && <div className="error-message">{paymentError}</div>}

              <div className="modal-footer">
                <button type="button" className="secondary-btn" onClick={() => setLedgerCustomer(null)}>
                  Close
                </button>

                <button type="submit" className="primary-btn" disabled={!ledgerCustomer.active}>
                  Record Payment
                </button>
              </div>
            </form>

            <div className="table-wrapper ledger-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Mode</th>
                    <th>Reference</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan="6">No ledger entries yet.</td>
                    </tr>
                  ) : (
                    ledgerEntries.map(entry => (
                      <tr key={entry.id}>
                        <td>{new Date(entry.createdAt).toLocaleString()}</td>
                        <td>{entry.entryType === 'PAYMENT' ? 'Payment' : entry.entryType === 'INVOICE' ? 'Invoice' : 'Opening balance'}</td>
                        <td>{entry.entryType === 'PAYMENT' ? '-' : ''}₹{money(entry.amount)}</td>
                        <td>{entry.paymentMode || '-'}</td>
                        <td>{entry.reference || '-'}</td>
                        <td>{entry.allocation ? `Settled ${entry.allocation}` : entry.remarks || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
