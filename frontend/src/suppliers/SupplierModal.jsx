import { useState } from 'react'
import { X } from 'lucide-react'
import './Suppliers.css'

const emptyForm = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstin: '',
  address: '',
}

export default function SupplierModal({ supplier, onClose, onSaved }) {
  const [form, setForm] = useState(() => Object.fromEntries(
    Object.keys(emptyForm).map(key => [key, supplier?.[key] || ''])
  ))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  async function saveSupplier(event) {
    event.preventDefault()
    setError('')
    if (!form.name.trim()) {
      setError('Supplier name is required')
      return
    }
    if (!form.phone.trim()) {
      setError('Phone number is required')
      return
    }

    setSaving(true)
    let saved
    try {
      const response = await fetch(supplier ? `/api/suppliers/${supplier.id}` : '/api/suppliers', {
        method: supplier ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(
          Object.entries(form).map(([key, value]) => [key, value.trim()])
        )),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Unable to save supplier')
      }
      saved = await response.json()
    } catch (err) {
      setError(err.message || 'Error saving supplier')
      setSaving(false)
      return
    }
    onSaved(saved)
  }

  return <div className="modal-overlay">
    <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="supplier-modal-title">
      <div className="modal-header">
        <div><h3 id="supplier-modal-title">{supplier ? 'Edit Supplier' : 'Add New Supplier'}</h3><p>Enter supplier details below.</p></div>
        <button className="icon-btn" type="button" onClick={onClose} disabled={saving} aria-label="Close supplier form"><X size={19}/></button>
      </div>
      <form onSubmit={saveSupplier}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="supplier-name">Supplier Name *</label>
            <input id="supplier-name" name="name" value={form.name} onChange={handleChange} placeholder="Enter supplier name" maxLength={150} required />
          </div>
          <div className="form-group">
            <label htmlFor="supplier-contact">Contact Person</label>
            <input id="supplier-contact" name="contactPerson" value={form.contactPerson} onChange={handleChange} placeholder="Enter contact person" maxLength={100} />
          </div>
          <div className="form-group">
            <label htmlFor="supplier-phone">Phone Number *</label>
            <input id="supplier-phone" name="phone" value={form.phone} onChange={handleChange} placeholder="Enter phone number" maxLength={20} required />
          </div>
          <div className="form-group">
            <label htmlFor="supplier-email">Email</label>
            <input id="supplier-email" type="email" name="email" value={form.email} onChange={handleChange} placeholder="Enter email address" maxLength={150} />
          </div>
          <div className="form-group">
            <label htmlFor="supplier-gstin">GSTIN</label>
            <input id="supplier-gstin" name="gstin" value={form.gstin} onChange={handleChange} placeholder="Enter GSTIN" maxLength={15} />
          </div>
          <div className="form-group full-width">
            <label htmlFor="supplier-address">Address</label>
            <textarea id="supplier-address" name="address" value={form.address} onChange={handleChange} placeholder="Enter supplier address" maxLength={500} rows="3" />
          </div>
        </div>
        {error && <div className="error-message" role="alert">{error}</div>}
        <div className="modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="primary-btn" disabled={saving}>{supplier ? 'Update Supplier' : 'Save Supplier'}</button>
        </div>
      </form>
    </div>
  </div>
}
