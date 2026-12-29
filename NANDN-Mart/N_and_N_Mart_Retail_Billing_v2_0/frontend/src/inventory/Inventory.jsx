import { AlertCircle, Boxes, Package, RefreshCw } from 'lucide-react'
import Stat from '../components/Stat'
import Field from '../components/Field'
import { money } from '../services/format'
import './Inventory.css'
export default function Inventory({ products, movements, loadProducts, loadMovements, movementProductId, adjustment, setAdjustment, inventoryUnits, setInventoryUnits, selectedUnitId, setSelectedUnitId, saveAdjustment, inventoryMessage }) {
 return <section className="content">
  <div className="section-heading"><div><h2>Inventory control</h2><p>Review available stock and record traceable stock corrections.</p></div><button className="secondary-btn" onClick={() => { loadProducts(); loadMovements() }}><RefreshCw size={15} /> Refresh</button></div>
  <div className="stats-row"><Stat icon={Package} label="Products tracked" value={products.length} /><Stat icon={AlertCircle} label="Out of stock" value={products.filter(p => Number(p.availableStock || 0) <= 0).length} /><Stat icon={Boxes} label="Positive stock items" value={products.filter(p => Number(p.availableStock || 0) > 0).length} /></div>
  <div className="panel"><div className="panel-title"><h3>Direct stock adjustment</h3><span className="tag">AUDIT LOGGED</span></div>
   <form className="form-grid inventory-form" onSubmit={saveAdjustment}>
    <Field label="Product"><select required value={adjustment.productId} onChange={async e => { const productId=e.target.value; setAdjustment({...adjustment,productId}); setInventoryUnits([]); setSelectedUnitId('BASE'); if(productId){ try { const r=await fetch(`/api/products/${productId}/units`); if(r.ok)setInventoryUnits(await r.json()) } catch { /* units are optional; base unit still works */ } } }}><option value="">Select product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select></Field>
    <Field label="Unit"><select value={selectedUnitId} onChange={e=>setSelectedUnitId(e.target.value)}><option value="BASE">Base unit</option>{inventoryUnits.map(u=><option key={u.id} value={String(u.id)}>{u.unitName} (1 = {u.baseQuantity} base units)</option>)}</select></Field>
    <Field label="Adjustment"><select value={adjustment.direction} onChange={e=>setAdjustment({...adjustment,direction:e.target.value})}><option value="ADD">Add stock</option><option value="REMOVE">Remove stock</option></select></Field>
    <Field label="Quantity"><input required type="number" min="0.001" step="0.001" value={adjustment.quantity} onChange={e=>setAdjustment({...adjustment,quantity:e.target.value})}/></Field>
    <Field label="Reason"><input required maxLength="300" value={adjustment.reason} onChange={e=>setAdjustment({...adjustment,reason:e.target.value})} placeholder="e.g. Physical stock count correction"/></Field>
    <div className="form-submit"><button className="primary-btn" type="submit">Save adjustment</button></div>
   </form>{inventoryMessage && <div className="notice-banner">{inventoryMessage}</div>}
  </div>
  <div className="panel"><div className="panel-title"><h3>Current stock</h3></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>SKU</th><th>BASE UNIT</th><th>AVAILABLE STOCK</th><th>BUY PRICE</th><th>SELL PRICE</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>{p.sku}</td><td>{p.unit}</td><td><b>{Number(p.availableStock||0).toLocaleString('en-IN')}</b></td><td>{money(p.purchasePrice)}</td><td>{money(p.sellingPrice)}</td></tr>)}</tbody></table></div></div>
  <div className="panel"><div className="panel-title"><h3>Recent stock movements</h3><select aria-label="Filter movements by product" value={movementProductId} onChange={e=>loadMovements(e.target.value)}><option value="">All products</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div className="table-wrap"><table><thead><tr><th>DATE</th><th>PRODUCT</th><th>TYPE</th><th>QTY</th><th>PREVIOUS</th><th>NEW STOCK</th><th>REASON</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Date(m.createdAt).toLocaleString('en-IN')}</td><td>{m.productName}</td><td>{m.movementType}</td><td>{m.quantityBase} {m.productUnit}</td><td>{m.previousStock}</td><td>{m.newStock}</td><td>{m.reason}</td></tr>)}{!movements.length&&<tr><td colSpan="7">No stock movements recorded yet.</td></tr>}</tbody></table></div></div>
 </section>
}
