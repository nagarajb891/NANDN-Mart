import './Suppliers.css'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Users, RefreshCw, RotateCcw } from 'lucide-react'
import SupplierModal from './SupplierModal'

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([])
  const [editingSupplier, setEditingSupplier] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [counts, setCounts] = useState({ active: 0, inactive: 0 })

  async function loadCounts() {
    const [activeResponse, inactiveResponse] = await Promise.all([
      fetch('/api/suppliers'),
      fetch('/api/suppliers/inactive'),
    ])

    if (!activeResponse.ok || !inactiveResponse.ok) {
      throw new Error('Unable to load supplier counts')
    }

    const [active, inactive] = await Promise.all([activeResponse.json(), inactiveResponse.json()])
    setCounts({ active: active.length, inactive: inactive.length })
  }

  async function loadSuppliers(inactive = false) {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(inactive ? '/api/suppliers/inactive' : '/api/suppliers')

      if (!response.ok) {
        throw new Error('Unable to load suppliers')
      }

      const data = await response.json()
      setSuppliers(data)
      await loadCounts()
    } catch (err) {
      setError(err.message || 'Error loading suppliers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSuppliers()
  }, [])

  useEffect(() => {
    if (!success) return undefined

    const timer = setTimeout(() => setSuccess(''), 4000)
    return () => clearTimeout(timer)
  }, [success])

  function openAddForm() {
    setEditingSupplier(null)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(supplier) {
    setEditingSupplier(supplier)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function supplierSaved() {
    setShowForm(false)
    setSuccess(editingSupplier ? 'Supplier updated successfully' : 'Supplier added successfully')
    setEditingSupplier(null)
    await loadSuppliers(showInactive)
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
      await loadSuppliers(showInactive)
    } catch (err) {
      setError(err.message || 'Error deactivating supplier')
    }
  }

  async function toggleInactive() {
    const next = !showInactive
    setShowInactive(next)
    await loadSuppliers(next)
  }

  async function activateSupplier(supplier) {
    const confirmed = window.confirm(
      `Are you sure you want to activate ${supplier.name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/suppliers/${supplier.id}/activate`, {
        method: 'PUT'
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to activate supplier')
      }

      setSuccess('Supplier activated successfully')
      await loadSuppliers(showInactive)
    } catch (err) {
      setError(err.message || 'Error activating supplier')
    }
  }

  const filteredSuppliers = suppliers.filter(supplier => {
    const text = search.toLowerCase()

    return (
      (supplier.name || '').toLowerCase().includes(text) ||
      (supplier.contactPerson || '').toLowerCase().includes(text) ||
      (supplier.phone || '').toLowerCase().includes(text) ||
      (supplier.email || '').toLowerCase().includes(text) ||
      (supplier.gstin || '').toLowerCase().includes(text) ||
      (supplier.address || '').toLowerCase().includes(text)
    )
  })

  return (
    <div className="content page-container">
      {error && !showForm && (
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
        <div className="stat-card supplier-counts">
          <div className="stat-icon">
            <Users size={22} />
          </div>
          <div className="count-group">
            <div>
              <p>Active Suppliers</p>
              <h3>{counts.active}</h3>
            </div>
            <div>
              <p>Inactive Suppliers</p>
              <h3>{counts.inactive}</h3>
            </div>
          </div>

          <button className="primary-btn" onClick={openAddForm}>
            <Plus size={17} />
            Add Supplier
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Supplier Directory</h3>
            <p>View and manage your suppliers.</p>
          </div>
        </div>

        <div className="supplier-toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search by name, contact, phone, email, GSTIN or address..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <div className="supplier-toolbar-actions">
            <button
              className="secondary-btn"
              onClick={() => loadSuppliers(showInactive)}
              disabled={loading}
            >
              <RefreshCw size={15} />
              Refresh
            </button>

            <button
              className="secondary-btn"
              onClick={toggleInactive}
              disabled={loading}
            >
              {showInactive ? 'Show active suppliers' : 'Show inactive suppliers'}
            </button>
          </div>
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
                  <td colSpan="7">
                    {showInactive ? 'No inactive suppliers found.' : 'No suppliers found.'}
                  </td>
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

                        {showInactive ? (
                          <button
                            className="icon-btn"
                            title="Activate supplier"
                            onClick={() => activateSupplier(supplier)}
                          >
                            <RotateCcw size={16} />
                          </button>
                        ) : (
                          <button
                            className="icon-btn danger"
                            title="Deactivate supplier"
                            onClick={() => deactivateSupplier(supplier)}
                          >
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

      {showForm && <SupplierModal supplier={editingSupplier} onClose={() => setShowForm(false)} onSaved={supplierSaved} />}
    </div>
  )
}
