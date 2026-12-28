import './Suppliers.css'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, X, Users, RefreshCw } from 'lucide-react'

const emptyForm = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstin: '',
  address: ''
}

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadSuppliers() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/suppliers')

      if (!response.ok) {
        throw new Error('Unable to load suppliers')
      }

      const data = await response.json()
      setSuppliers(data)
    } catch (err) {
      setError(err.message || 'Error loading suppliers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSuppliers()
  }, [])

  function openAddForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(supplier) {
    setEditingId(supplier.id)
    setForm({
      name: supplier.name || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      gstin: supplier.gstin || '',
      address: supplier.address || ''
    })
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  async function saveSupplier(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!form.name.trim()) {
      setError('Supplier name is required')
      return
    }

    const url = editingId
      ? `/api/suppliers/${editingId}`
      : '/api/suppliers'

    try {
      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          contactPerson: form.contactPerson.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          gstin: form.gstin.trim(),
          address: form.address.trim()
        })
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to save supplier')
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingId(null)
      setSuccess(editingId
        ? 'Supplier updated successfully'
        : 'Supplier added successfully')

      await loadSuppliers()
    } catch (err) {
      setError(err.message || 'Error saving supplier')
    }
  }

  async function deactivateSupplier(supplier) {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${supplier.name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/suppliers/${supplier.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Unable to deactivate supplier')
      }

      setSuccess('Supplier deactivated successfully')
      await loadSuppliers()
    } catch (err) {
      setError(err.message || 'Error deactivating supplier')
    }
  }

  const filteredSuppliers = suppliers.filter(supplier => {
    const text = search.toLowerCase()

    return (
      (supplier.name || '').toLowerCase().includes(text) ||
      (supplier.contactPerson || '').toLowerCase().includes(text) ||
      (supplier.phone || '').toLowerCase().includes(text) ||
      (supplier.gstin || '').toLowerCase().includes(text)
    )
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Suppliers</h2>
          <p>Manage your suppliers and their contact information.</p>
        </div>

        <button className="primary-btn" onClick={openAddForm}>
          <Plus size={17} />
          Add Supplier
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="success-message">
          {success}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Users size={22} />
          </div>
          <div>
            <p>Total Active Suppliers</p>
            <h3>{suppliers.length}</h3>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Supplier Directory</h3>
            <p>View and manage your suppliers.</p>
          </div>

          <button
            className="secondary-btn"
            onClick={loadSuppliers}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        <div className="search-box">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search by name, contact, phone or GSTIN..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Supplier Name</th>
                <th>Contact Person</th>
                <th>Phone</th>
                <th>Email</th>
                <th>GSTIN</th>
                <th>Address</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7">Loading suppliers...</td>
                </tr>
              ) : filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan="7">No suppliers found.</td>
                </tr>
              ) : (
                filteredSuppliers.map(supplier => (
                  <tr key={supplier.id}>
                    <td><strong>{supplier.name}</strong></td>
                    <td>{supplier.contactPerson || '-'}</td>
                    <td>{supplier.phone || '-'}</td>
                    <td>{supplier.email || '-'}</td>
                    <td>{supplier.gstin || '-'}</td>
                    <td>{supplier.address || '-'}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="icon-btn"
                          title="Edit supplier"
                          onClick={() => openEditForm(supplier)}
                        >
                          <Edit size={16} />
                        </button>

                        <button
                          className="icon-btn danger"
                          title="Deactivate supplier"
                          onClick={() => deactivateSupplier(supplier)}
                        >
                          <Trash2 size={16} />
                        </button>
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
                <h3>{editingId ? 'Edit Supplier' : 'Add New Supplier'}</h3>
                <p>Enter supplier details below.</p>
              </div>

              <button
                className="icon-btn"
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveSupplier}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Supplier Name *</label>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter supplier name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Contact Person</label>
                  <input
                    name="contactPerson"
                    value={form.contactPerson}
                    onChange={handleChange}
                    placeholder="Enter contact person"
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                  />
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="Enter email address"
                  />
                </div>

                <div className="form-group">
                  <label>GSTIN</label>
                  <input
                    name="gstin"
                    value={form.gstin}
                    onChange={handleChange}
                    placeholder="Enter GSTIN"
                  />
                </div>

                <div className="form-group full-width">
                  <label>Address</label>
                  <textarea
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Enter supplier address"
                    rows="3"
                  />
                </div>
              </div>

              {error && (
                <div className="error-message">{error}</div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-btn">
                  {editingId ? 'Update Supplier' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
