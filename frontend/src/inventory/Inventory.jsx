import { useState } from 'react'
import { AlertCircle, Boxes, Package, RefreshCw, Save, ClipboardCheck, Search, X } from 'lucide-react'
import Stat from '../components/Stat'
import Field from '../components/Field'
import './Inventory.css'

const gstRates = ['0', '0.1', '0.25', '1.5', '3', '5', '12', '18', '28']
const reasonOptions = [
  ['MISSED_STOCK_ENTRY', 'Missed stock entry'],
  ['PHYSICAL_STOCK_CORRECTION', 'Physical stock correction'],
  ['DAMAGED_GOODS', 'Damaged goods'],
  ['EXPIRED_GOODS', 'Expired goods'],
  ['STOCK_DISCREPANCY', 'Stock discrepancy'],
  ['OTHER', 'Other']
]
const localDate = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const blankReconciliation = () => ({ productId: '', physicalQuantity: '', condition: 'SALEABLE', reason: 'PHYSICAL_STOCK_CORRECTION', otherReason: '', adjustmentDate: localDate(), performedBy: 'Administrator' })

export default function Inventory({ products, inactiveProducts, movements, loadProducts, loadInactiveProducts, loadMovements, adjustment, setAdjustment, inventoryUnits, setInventoryUnits, selectedUnitId, setSelectedUnitId, saveAdjustment, saveInventoryDetails, inventoryMessage }) {
  const [inventoryDrafts, setInventoryDrafts] = useState({})
  const [savingInventoryDetails, setSavingInventoryDetails] = useState(null)
  const [inventoryDetailsMessage, setInventoryDetailsMessage] = useState('')
  const [reconciliation, setReconciliation] = useState(blankReconciliation)
  const [reconciliationMessage, setReconciliationMessage] = useState('')
  const [reconciling, setReconciling] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [overviewSearch, setOverviewSearch] = useState('')
  const [movementSearch, setMovementSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('all')
  const allProducts = [...products, ...inactiveProducts]
  const lowStockProducts = products.filter(p => Number(p.minimumStock || 0) > 0 && Number(p.availableStock || 0) <= Number(p.minimumStock))
  const outOfStockProducts = products.filter(p => Number(p.availableStock || 0) <= 0)
  const visibleProducts = allProducts.filter(product => {
    const matchesStock = stockFilter === 'low'
      ? lowStockProducts.some(item => item.id === product.id)
      : stockFilter === 'out'
        ? outOfStockProducts.some(item => item.id === product.id)
        : true
    const query = overviewSearch.trim().toLocaleLowerCase()
    const matchesSearch = !query || [product.name, product.sku].some(value => String(value || '').toLocaleLowerCase().includes(query))
    return matchesStock && matchesSearch
  })
  function toggleStockFilter(filter) {
    setStockFilter(current => current === filter ? 'all' : filter)
    setActiveTab('overview')
  }
  const visibleMovements = movements.filter(movement => {
    const query = movementSearch.trim().toLocaleLowerCase()
    if (!query) return true
    return [movement.productName, movement.productSku, movement.sku, movement.movementType, movement.reason, movement.performedBy, movement.stockCondition, movement.createdAt, movement.quantityBase, movement.productUnit, movement.previousStock, movement.newStock, movement.physicalPreviousStock, movement.physicalNewStock, movement.difference]
      .some(value => String(value ?? '').toLocaleLowerCase().includes(query))
  })
  const reconciliationProduct = allProducts.find(p => String(p.id) === reconciliation.productId)
  const reconciliationDifference = reconciliationProduct && reconciliation.physicalQuantity !== ''
    ? Number(reconciliation.physicalQuantity) - Number(reconciliationProduct.totalStock || 0)
    : null

  async function saveDetails(product) {
    const draft = inventoryDrafts[product.id] || {}
    const details = {
      minimumStock: draft.minimumStock ?? String(product.minimumStock || 0),
      purchasePrice: draft.purchasePrice ?? String(product.purchasePrice || 0),
      sellingPrice: draft.sellingPrice ?? String(product.sellingPrice || 0),
      gstRate: draft.gstRate ?? String(product.gstRate || 0)
    }
    if (Object.values(details).some(value => value === '' || !Number.isFinite(Number(value)) || Number(value) < 0)) {
      setInventoryDetailsMessage('Minimum stock, prices, and GST rate must be zero or greater.')
      return
    }
    setSavingInventoryDetails(product.id)
    setInventoryDetailsMessage('')
    const result = await saveInventoryDetails(product.id, details)
    setSavingInventoryDetails(null)
    if (result.ok) {
      setInventoryDrafts(current => { const next = { ...current }; delete next[product.id]; return next })
      setInventoryDetailsMessage('Inventory details saved.')
    } else setInventoryDetailsMessage(result.message)
  }

  async function submitReconciliation(event) {
    event.preventDefault()
    setReconciling(true)
    setReconciliationMessage('')
    const reason = reconciliation.reason === 'OTHER' ? reconciliation.otherReason.trim() : reasonOptions.find(item => item[0] === reconciliation.reason)?.[1]
    try {
      const response = await fetch('/api/inventory/reconciliations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: Number(reconciliation.productId),
          physicalQuantity: Number(reconciliation.physicalQuantity),
          condition: reconciliation.condition,
          reason,
          adjustmentDate: reconciliation.adjustmentDate,
          performedBy: reconciliation.performedBy.trim()
        })
      })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || 'Could not reconcile stock') }
      setReconciliationMessage(`Reconciliation recorded. Difference: ${reconciliationDifference > 0 ? '+' : ''}${reconciliationDifference}.`)
      setReconciliation(blankReconciliation())
      await Promise.all([loadProducts(), loadInactiveProducts(), loadMovements()])
    } catch (error) { setReconciliationMessage(error.message || 'Could not reach the server') }
    finally { setReconciling(false) }
  }

  return <section className="content">
    <div className="section-heading inventory-page-actions"><p>Review stock balances, pricing, tax, and inventory activity.</p><button className="secondary-btn" onClick={() => { loadProducts(); loadInactiveProducts(); loadMovements() }}><RefreshCw size={15} /> Refresh</button></div>
    <div className="stats-row inventory-stats-row"><button type="button" className={`inventory-stat-link ${activeTab === 'overview' && stockFilter === 'all' && !overviewSearch ? 'active' : ''}`} aria-label="Show all tracked products" onClick={() => { setStockFilter('all'); setOverviewSearch(''); setActiveTab('overview') }}><Stat icon={Package} label="Products tracked" value={allProducts.length} /></button><button type="button" className={`inventory-stat-link ${stockFilter === 'out' ? 'active' : ''}`} aria-pressed={stockFilter === 'out'} onClick={() => toggleStockFilter('out')}><Stat icon={AlertCircle} label="Out of stock" value={outOfStockProducts.length} /></button><button type="button" className={`inventory-stat-link ${stockFilter === 'low' ? 'active' : ''}`} aria-pressed={stockFilter === 'low'} onClick={() => toggleStockFilter('low')}><Stat icon={Boxes} label="Low stock items" value={lowStockProducts.length} /></button></div>
    <div className="inventory-tabs" role="tablist" aria-label="Inventory workflows">
      <button id="inventory-tab-overview" type="button" role="tab" aria-selected={activeTab === 'overview'} className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>Inventory overview</button>
      <button id="inventory-tab-adjustment" type="button" role="tab" aria-selected={activeTab === 'adjustment'} className={activeTab === 'adjustment' ? 'active' : ''} onClick={() => setActiveTab('adjustment')}>Stock adjustment</button>
      <button id="inventory-tab-reconcile" type="button" role="tab" aria-selected={activeTab === 'reconcile'} className={activeTab === 'reconcile' ? 'active' : ''} onClick={() => setActiveTab('reconcile')}>Physical count</button>
      <button id="inventory-tab-movements" type="button" role="tab" aria-selected={activeTab === 'movements'} className={activeTab === 'movements' ? 'active' : ''} onClick={() => setActiveTab('movements')}>Movement history</button>
    </div>

    <div className="panel inventory-workflow-panel" hidden={activeTab !== 'adjustment'}><div className="panel-title"><div><h3>Stock adjustment</h3><p>Record an increase or decrease to saleable stock.</p></div></div>
      <form className="form-grid inventory-form" onSubmit={saveAdjustment}>
        <Field label="Product"><select required value={adjustment.productId} onChange={async e => { const productId = e.target.value; setAdjustment({ ...adjustment, productId }); setInventoryUnits([]); setSelectedUnitId('BASE'); if (productId) { try { const r = await fetch(`/api/products/${productId}/units`); if (r.ok) setInventoryUnits(await r.json()) } catch { /* base unit remains available */ } } }}><option value="">Select product</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select></Field>
        <Field label="Unit"><select value={selectedUnitId} onChange={e => setSelectedUnitId(e.target.value)}><option value="BASE">Base unit</option>{inventoryUnits.map(u => <option key={u.id} value={String(u.id)}>{u.unitName} (1 = {u.baseQuantity} base units)</option>)}</select></Field>
        <Field label="Stock change"><select value={adjustment.direction} onChange={e => setAdjustment({ ...adjustment, direction: e.target.value })}><option value="ADD">Stock increase</option><option value="REMOVE">Stock decrease</option></select></Field>
        <Field label="Quantity"><input required type="number" min="0.001" step="0.001" value={adjustment.quantity} onChange={e => setAdjustment({ ...adjustment, quantity: e.target.value })}/></Field>
        <Field label="Reason"><input required maxLength="300" value={adjustment.reason} onChange={e => setAdjustment({ ...adjustment, reason: e.target.value })} placeholder="Missed stock entry, damage, discrepancy..."/></Field>
        <Field label="Performed by"><input required maxLength="80" value={adjustment.performedBy || ''} onChange={e => setAdjustment({ ...adjustment, performedBy: e.target.value })}/></Field>
        <div className="form-submit"><button className="primary-btn" type="submit">Save adjustment</button></div>
      </form>{inventoryMessage && <div className="notice-banner">{inventoryMessage}</div>}
    </div>

    <div className="panel inventory-workflow-panel" hidden={activeTab !== 'reconcile'}><div className="panel-title"><div><h3>Physical count reconciliation</h3><p>Compare the counted quantity with the system balance and record the difference.</p></div></div>
      <form className="form-grid inventory-form" onSubmit={submitReconciliation}>
        <Field label="Product"><select required value={reconciliation.productId} onChange={event => setReconciliation(current => ({ ...current, productId: event.target.value }))}><option value="">Select product</option>{allProducts.map(p => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select></Field>
        <Field label="Physical quantity counted"><input required type="number" min="0" step="0.001" value={reconciliation.physicalQuantity} onChange={event => setReconciliation(current => ({ ...current, physicalQuantity: event.target.value }))}/></Field>
        <Field label="Stock condition affected"><select value={reconciliation.condition} onChange={event => setReconciliation(current => ({ ...current, condition: event.target.value }))}><option value="SALEABLE">Saleable</option><option value="DAMAGED">Damaged</option><option value="QUARANTINE">Unsellable / Quarantine</option></select></Field>
        <Field label="Adjustment reason"><select value={reconciliation.reason} onChange={event => setReconciliation(current => ({ ...current, reason: event.target.value }))}>{reasonOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        {reconciliation.reason === 'OTHER' && <Field label="Other reason"><input required maxLength="300" value={reconciliation.otherReason} onChange={event => setReconciliation(current => ({ ...current, otherReason: event.target.value }))}/></Field>}
        <Field label="Adjustment date"><input required type="date" value={reconciliation.adjustmentDate} onChange={event => setReconciliation(current => ({ ...current, adjustmentDate: event.target.value }))}/></Field>
        <Field label="Performed by"><input required maxLength="80" value={reconciliation.performedBy} onChange={event => setReconciliation(current => ({ ...current, performedBy: event.target.value }))}/></Field>
        <div className="reconciliation-difference"><span>System physical quantity</span><b>{reconciliationProduct ? Number(reconciliationProduct.totalStock || 0).toLocaleString('en-IN') : '—'}</b><span>Difference</span><b className={reconciliationDifference > 0 ? 'difference-positive' : reconciliationDifference < 0 ? 'difference-negative' : ''}>{reconciliationDifference == null ? '—' : `${reconciliationDifference > 0 ? '+' : ''}${reconciliationDifference.toFixed(3)}`}</b></div>
        <div className="form-submit"><button className="primary-btn" type="submit" disabled={reconciling}>{reconciling ? 'Saving...' : <><ClipboardCheck size={16}/> Record reconciliation</>}</button></div>
      </form>{reconciliationMessage && <div className="notice-banner">{reconciliationMessage}</div>}
    </div>

    <div className="panel inventory-workflow-panel" hidden={activeTab !== 'overview'}>
      <div className="panel-title inventory-overview-heading"><div><h3>Stock, pricing, and tax</h3><p>Current quantities and product inventory settings in one place. Save settings per product.</p></div><label className="inventory-search"><Search size={16}/><input type="search" aria-label="Search inventory by product or SKU" placeholder="Search product name or SKU..." value={overviewSearch} onChange={event => setOverviewSearch(event.target.value)}/>{overviewSearch && <button type="button" aria-label="Clear inventory search" onClick={() => setOverviewSearch('')}><X size={15}/></button>}</label></div>
      <div className="table-wrap">
        <table className="inventory-overview-table">
          <thead><tr><th>PRODUCT</th><th>SKU</th><th>PHYSICAL</th><th>SALEABLE</th><th>DAMAGED</th><th>QUARANTINE</th><th>AVAILABLE</th><th>MINIMUM</th><th>BUY PRICE (₹)</th><th>SELL PRICE (₹)</th><th>GST</th><th></th></tr></thead>
          <tbody>
            {visibleProducts.map(product => {
              const draft = inventoryDrafts[product.id] || {}
              const setDraft = (key, value) => setInventoryDrafts(current => ({ ...current, [product.id]: { ...current[product.id], [key]: value } }))
              return <tr key={product.id}>
                <td><b>{product.name}</b><small className="stock-unit">{product.unit}</small></td>
                <td>{product.sku}</td>
                <td className="inventory-number">{Number(product.totalStock || 0).toLocaleString('en-IN')}</td>
                <td className="inventory-number">{Number(product.availableStock || 0).toLocaleString('en-IN')}</td>
                <td className="inventory-number">{Number(product.damagedStock || 0).toLocaleString('en-IN')}</td>
                <td className="inventory-number">{Number(product.quarantineStock || 0).toLocaleString('en-IN')}</td>
                <td className="inventory-number"><b>{Number(product.availableStock || 0).toLocaleString('en-IN')}</b></td>
                <td><input className="minimum-stock-input" aria-label={`Minimum stock for ${product.name}`} type="number" min="0" step="0.001" value={draft.minimumStock ?? String(product.minimumStock || 0)} onChange={event => setDraft('minimumStock', event.target.value)}/></td>
                <td><input className="inventory-price-input" aria-label={`Purchase price for ${product.name}`} type="number" min="0" step="0.01" value={draft.purchasePrice ?? String(product.purchasePrice || 0)} onChange={event => setDraft('purchasePrice', event.target.value)}/></td>
                <td><input className="inventory-price-input" aria-label={`Selling price for ${product.name}`} type="number" min="0" step="0.01" value={draft.sellingPrice ?? String(product.sellingPrice || 0)} onChange={event => setDraft('sellingPrice', event.target.value)}/></td>
                <td><select className="inventory-gst-input" aria-label={`GST rate for ${product.name}`} value={draft.gstRate ?? String(product.gstRate || 0)} onChange={event => setDraft('gstRate', event.target.value)}>{gstRates.map(rate => <option key={rate} value={rate}>{rate}%</option>)}</select></td>
                <td className="inventory-row-actions"><button type="button" className="secondary-btn inventory-save" disabled={savingInventoryDetails === product.id || inventoryDrafts[product.id] === undefined} onClick={() => saveDetails(product)}><Save size={14}/>{savingInventoryDetails === product.id ? 'Saving' : 'Save'}</button></td>
              </tr>
            })}
            {!visibleProducts.length && <tr><td colSpan="12" className="inventory-empty">{overviewSearch || stockFilter !== 'all' ? 'No products match this search or stock filter.' : 'No products found.'}{(overviewSearch || stockFilter !== 'all') && <button type="button" className="text-btn" onClick={() => { setOverviewSearch(''); setStockFilter('all') }}>Clear filters</button>}</td></tr>}
          </tbody>
        </table>
      </div>
      {inventoryDetailsMessage && <div className="notice-banner">{inventoryDetailsMessage}</div>}
    </div>

    <div className="panel inventory-workflow-panel" hidden={activeTab !== 'movements'}><div className="panel-title inventory-movements-heading"><div><h3>Stock movement history</h3><p>Review purchases, sales, returns, adjustments, and reconciliations.</p></div><label className="inventory-movement-search"><Search size={16}/><input type="search" aria-label="Search movement history" placeholder="Search product, SKU, movement, reason..." value={movementSearch} onChange={event => setMovementSearch(event.target.value)}/>{movementSearch && <button type="button" aria-label="Clear movement search" onClick={() => setMovementSearch('')}><X size={15}/></button>}</label></div><div className="table-wrap"><table className="inventory-movements-table"><thead><tr><th>DATE</th><th>PRODUCT</th><th>TYPE</th><th>QTY</th><th>SALEABLE PREVIOUS</th><th>SALEABLE NEW</th><th>PHYSICAL BEFORE</th><th>PHYSICAL AFTER</th><th>DIFFERENCE</th><th>CONDITION</th><th>PERFORMED BY</th><th>REASON</th></tr></thead><tbody>{visibleMovements.map(m => <tr key={m.id}><td>{new Date(m.createdAt).toLocaleString('en-IN')}</td><td>{m.productName}</td><td>{m.movementType}</td><td>{m.quantityBase} {m.productUnit}</td><td>{m.previousStock}</td><td>{m.newStock}</td><td>{m.physicalPreviousStock ?? '-'}</td><td>{m.physicalNewStock ?? '-'}</td><td>{m.difference == null ? '-' : Number(m.difference).toFixed(3)}</td><td>{m.stockCondition || '-'}</td><td>{m.performedBy || '-'}</td><td>{m.reason}</td></tr>)}{!visibleMovements.length && <tr><td colSpan="12" className="inventory-empty">{movementSearch ? 'No movements match your search.' : 'No stock movements recorded yet.'}{movementSearch && <button type="button" className="text-btn" onClick={() => setMovementSearch('')}>Clear search</button>}</td></tr>}</tbody></table></div></div>
  </section>
}
