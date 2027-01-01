import './Purchases.css'
import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Search, X, Trash2, Send, PackageCheck, Ban, ArrowLeft } from 'lucide-react'
import SupplierModal from '../suppliers/SupplierModal'

const today = () => new Date().toISOString().slice(0, 10)
const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const emptyItem = { productId: '', unitId: '', quantity: '1', purchasePrice: '', gstRate: '0' }

async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${response.status})`)
  }
  if (response.status === 204) return null
  return response.json()
}

export default function Purchases() {
  const [purchases, setPurchases] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showSupplierForm, setShowSupplierForm] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(today())
  const [selected, setSelected] = useState(null)
  const [items, setItems] = useState([])
  const [units, setUnits] = useState([])
  const [itemForm, setItemForm] = useState(emptyItem)
  const [busy, setBusy] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  async function loadPurchases() {
    setLoading(true); setError('')
    try { setPurchases(await api('/api/purchases')) }
    catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }
  async function loadLookups() {
    try {
      const [s, p] = await Promise.all([api('/api/suppliers'), api('/api/products')])
      setSuppliers(current => [...s, ...current.filter(item => !s.some(supplier => supplier.id === item.id))]); setProducts(p)
    } catch (e) { setError(e.message) }
  }
  useEffect(() => { loadPurchases(); loadLookups() }, [])

  function supplierSaved(supplier) {
    setSuppliers(current => [...current.filter(item => item.id !== supplier.id), supplier]
      .sort((a, b) => a.name.localeCompare(b.name)))
    setSupplierId(String(supplier.id))
    setShowSupplierForm(false)
    setError('')
    setSuccess('Supplier added successfully.')
  }

  async function openPurchase(purchase) {
    setSelected(purchase); setError(''); setSuccess(''); setItemForm(emptyItem); setUnits([])
    try { setItems(await api(`/api/purchases/${purchase.id}/items`)) }
    catch (e) { setError(e.message); setItems([]) }
  }
  async function refreshSelected() {
    await loadPurchases()
    if (selected) {
      const fresh = await api('/api/purchases')
      const updated = fresh.find(p => p.id === selected.id) || selected
      setSelected(updated)
      setItems(await api(`/api/purchases/${selected.id}/items`))
    }
  }
  async function createDraft(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const draft = await api('/api/purchases/draft', { method: 'POST', body: JSON.stringify({ supplierId: Number(supplierId), purchaseDate }) })
      setShowCreate(false); setSupplierId(''); setPurchaseDate(today())
      await loadPurchases(); await openPurchase(draft)
      setSuccess('Purchase draft created. Add purchase items below.')
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  async function loadUnits(productId) {
    setUnits([])
    if (!productId) return
    try { setUnits(await api(`/api/products/${productId}/units`)) }
    catch (e) { setError(e.message) }
  }
  async function addItem(e) {
    e.preventDefault(); if (!selected) return
    setError(''); setSuccess(''); setBusy(true)
    try {
      await api(`/api/purchases/${selected.id}/items`, { method: 'POST', body: JSON.stringify({
        productId: Number(itemForm.productId), unitId: itemForm.unitId ? Number(itemForm.unitId) : null,
        quantity: Number(itemForm.quantity), purchasePrice: Number(itemForm.purchasePrice), gstRate: Number(itemForm.gstRate)
      }) })
      setItemForm(emptyItem); setUnits([]); await refreshSelected(); setSuccess('Purchase item added.')
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  async function removeItem(item) {
    if (!window.confirm('Remove this item from the purchase?')) return
    try { await api(`/api/purchases/${selected.id}/items/${item.id}`, { method: 'DELETE' }); await refreshSelected(); setSuccess('Item removed.') }
    catch (e) { setError(e.message) }
  }
  async function runAction(action, label, extra = {}) {
    if (!selected) return
    setError(''); setSuccess(''); setBusy(true)
    try {
      await api(`/api/purchases/${selected.id}/${action}`, { method: 'POST', ...(Object.keys(extra).length ? { body: JSON.stringify(extra) } : {}) })
      await refreshSelected(); setSuccess(label)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  async function deletePurchase() {
    if (!selected) return
    if (!window.confirm(`Delete purchase ${selected.purchaseNumber || ''}? This cannot be undone.`)) return
    setError(''); setSuccess(''); setBusy(true)
    try {
      await api(`/api/purchases/${selected.id}`, { method: 'DELETE' })
      setSelected(null); setItems([]); setSuccess('Purchase deleted.')
      await loadPurchases()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  async function cancelPurchase() {
    const reason = cancelReason.trim()
    if (!reason) { setError('Enter a cancellation reason.'); return }
    await runAction('cancel', 'Purchase cancelled.', { reason })
    setCancelReason('')
  }

  const filtered = useMemo(() => purchases.filter(p => {
    const supplier = p.supplier?.name || p.supplierName || ''
    return `${p.purchaseNumber || ''} ${supplier} ${p.status || ''} ${p.supplierInvoiceNumber || ''}`.toLowerCase().includes(search.toLowerCase())
  }), [purchases, search])
  const selectedSupplier = selected?.supplier?.name || selected?.supplierName || suppliers.find(s => s.id === selected?.supplierId)?.name || '-'
  const canEdit = selected?.status === 'DRAFT'

  if (selected) return (
    <div className="purchase-page content">
      <div className="purchase-card purchase-detail">
        <div className="purchase-heading">
          <div><button className="purchase-back" onClick={() => { setSelected(null); setError(''); setSuccess('') }}><ArrowLeft size={16}/> Back to purchases</button><h2>{selected.purchaseNumber || `Purchase #${selected.id}`}</h2><p>{selectedSupplier} · {selected.purchaseDate || '-'}</p></div>
          <span className={`purchase-status ${String(selected.status || '').toLowerCase()}`}>{selected.status || 'UNKNOWN'}</span>
        </div>
        {error && <div className="purchase-alert error">{error}</div>}{success && <div className="purchase-alert success">{success}</div>}
        <div className="purchase-summary-grid">
          <span className="purchase-summary-title">Purchase summary</span>
          <div><span>Subtotal</span><strong>{money(selected.subtotal)}</strong></div><div><span>GST</span><strong>{money(selected.gstAmount)}</strong></div><div><span>Grand total</span><strong>{money(selected.grandTotal)}</strong></div>
        </div>
      {canEdit && <section className="purchase-detail-section">
        <div className="purchase-card-title"><div><h3>Add purchase item</h3><p>Purchase price is entered per selected purchase unit, excluding GST.</p></div></div>
        <form className="purchase-item-form" onSubmit={addItem}>
          <label>Product *<select required value={itemForm.productId} onChange={e => { setItemForm(v => ({ ...v, productId: e.target.value, unitId: '' })); loadUnits(e.target.value) }}><option value="">Select product</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}</select></label>
          <label>Purchase unit<select value={itemForm.unitId} onChange={e => setItemForm(v => ({ ...v, unitId: e.target.value }))}><option value="">Base unit</option>{units.filter(u => !u.unitType || u.unitType === 'PURCHASE' || u.unitType === 'BOTH').map(u => <option key={u.id} value={u.id}>{u.unitName} · {u.baseQuantity} base units</option>)}</select></label>
          <label>Quantity *<input required min="0.001" step="0.001" type="number" value={itemForm.quantity} onChange={e => setItemForm(v => ({ ...v, quantity: e.target.value }))}/></label>
          <label>Unit purchase price (₹) *<input required min="0" step="0.01" type="number" value={itemForm.purchasePrice} onChange={e => setItemForm(v => ({ ...v, purchasePrice: e.target.value }))}/></label>
          <label>GST rate (%)<select value={itemForm.gstRate} onChange={e => setItemForm(v => ({ ...v, gstRate: e.target.value }))}>{['0','0.1','0.25','3','5','12','18','28'].map(rate => <option key={rate} value={rate}>{rate}%</option>)}</select></label>
          <button className="purchase-primary" disabled={busy || !products.length}><Plus size={16}/> Add item</button>
        </form>
      </section>}
      <section className="purchase-detail-section">
        <div className="purchase-card-title"><div><h3>Purchase items</h3><p>{items.length} item(s) in this purchase</p></div></div>
        <div className="purchase-table-wrap"><table className="purchase-table"><thead><tr><th>Product</th><th>Unit</th><th>Quantity</th><th>Base quantity</th><th>Unit price</th><th>GST</th><th>Line total</th>{canEdit && <th>Action</th>}</tr></thead><tbody>
          {items.length === 0 ? <tr><td colSpan={canEdit ? 8 : 7} className="purchase-empty">No items added yet.</td></tr> : items.map(item => <tr key={item.id}><td><strong>{item.productName || item.product?.name || `Product #${item.productId}`}</strong></td><td>{item.unitName || item.productUnit?.unitName || '-'}</td><td>{item.quantity}</td><td>{item.baseQuantity}</td><td>{money(item.purchasePrice)}</td><td>{money(item.gstAmount)} ({item.gstRate || 0}%)</td><td>{money(item.lineTotal)}</td>{canEdit && <td><button className="purchase-icon danger" title="Remove item" onClick={() => removeItem(item)}><Trash2 size={15}/></button></td>}</tr>)}
        </tbody></table></div>
      </section>
      <section className="purchase-actions">
        {selected.status === 'DRAFT' && <button className="purchase-primary" disabled={busy || items.length === 0} onClick={() => runAction('submit', 'Purchase submitted for receiving.')}><Send size={16}/> Submit purchase</button>}
        {selected.status === 'PENDING' && <button className="purchase-primary" disabled={busy} onClick={() => runAction('receive', 'Purchase received and inventory updated.')}><PackageCheck size={16}/> Receive purchase</button>}
        {(selected.status === 'DRAFT' || selected.status === 'PENDING') && <div className="purchase-cancel"><input placeholder="Reason for cancellation" value={cancelReason} onChange={e => setCancelReason(e.target.value)}/><button className="purchase-danger" disabled={busy} onClick={cancelPurchase}><Ban size={15}/> Cancel purchase</button></div>}
        {selected.status === 'RECEIVED' && <p className="purchase-note">This purchase has been received. Inventory was updated when it was received.</p>}
        {selected.status === 'CANCELLED' && <p className="purchase-note">Cancellation reason: {selected.cancellationReason || 'Not provided'}</p>}
        {selected.status !== 'RECEIVED' && <button className="purchase-danger" disabled={busy} onClick={deletePurchase}><Trash2 size={15}/> Delete purchase</button>}
      </section>
      </div>
    </div>
  )

  return (
    <div className="purchase-page content">
      {error && <div className="purchase-alert error">{error}</div>}{success && <div className="purchase-alert success">{success}</div>}
      <div className="purchase-summary-grid"><div><span>Total purchases</span><strong>{purchases.length}</strong></div><div><span>Pending receiving</span><strong>{purchases.filter(p => p.status === 'PENDING').length}</strong></div><div><span>Received purchases</span><strong>{purchases.filter(p => p.status === 'RECEIVED').length}</strong></div></div>
      <section className="purchase-card">
        <div className="purchase-card-title"><div><h3>Purchase register</h3><p>View and manage purchase records.</p></div><div className="purchase-card-actions"><button className="purchase-secondary" onClick={loadPurchases} disabled={loading}><RefreshCw size={15}/> Refresh</button><button className="purchase-secondary" onClick={() => setShowSupplierForm(true)}><Plus size={15}/> Add Supplier</button><button className="purchase-primary" onClick={() => { setShowCreate(true); setError('') }}><Plus size={15}/> New Purchase</button></div></div>
        <div className="purchase-toolbar"><div className="purchase-search"><Search size={16}/><input placeholder="Search purchase number, supplier or status..." value={search} onChange={e => setSearch(e.target.value)}/></div></div>
        <div className="purchase-table-wrap"><table className="purchase-table">        <thead><tr><th>Purchase No.</th><th>Date</th><th>Supplier</th><th>Subtotal</th><th>GST</th><th>Grand total</th><th>Status</th></tr></thead><tbody>
                  {loading ? <tr><td colSpan="7" className="purchase-empty">Loading purchases...</td></tr> : filtered.length === 0 ? <tr><td colSpan="7" className="purchase-empty">No purchases found. Create your first purchase.</td></tr> : filtered.map(p => <tr key={p.id}><td><button className="purchase-link" title="View purchase details" onClick={() => openPurchase(p)}>{p.purchaseNumber || `PUR-${p.id}`}</button></td><td>{p.purchaseDate || '-'}</td><td>{p.supplier?.name || p.supplierName || '-'}</td><td>{money(p.subtotal)}</td><td>{money(p.gstAmount)}</td><td><strong>{money(p.grandTotal)}</strong></td><td><span className={`purchase-status ${String(p.status || '').toLowerCase()}`}>{p.status}</span></td></tr>)}
        </tbody></table></div>
      </section>
      {showCreate && !showSupplierForm && <div className="purchase-modal-backdrop"><form className="purchase-modal" onSubmit={createDraft}><div className="purchase-modal-head"><div><h3>Create purchase draft</h3><p>Select supplier and purchase date to start.</p></div><button type="button" className="purchase-icon" onClick={() => setShowCreate(false)} aria-label="Close purchase draft"><X size={18}/></button></div>
        <label>Supplier *<select required value={supplierId} onChange={e => setSupplierId(e.target.value)}><option value="">Select supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Purchase date *<input required type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)}/></label>
        {suppliers.length === 0 && <p className="purchase-note">No active suppliers found. Add a supplier before creating a purchase.</p>}
        <div className="purchase-modal-actions"><button type="button" className="purchase-secondary" onClick={() => setShowCreate(false)}>Close</button><button className="purchase-primary" disabled={busy || suppliers.length === 0}>Create draft</button></div>
      </form></div>}
      {showSupplierForm && <SupplierModal onClose={() => setShowSupplierForm(false)} onSaved={supplierSaved} />}
    </div>
  )
}
