import { Package, Plus, RefreshCw, Search, Tags } from 'lucide-react'
import Stat from '../components/Stat'
import Field from '../components/Field'
import { money } from '../services/format'
import './Products.css'

const categories = [
  'Beverages', 'Dry Fruits & Nuts', 'Flours', 'Ghee', 'Honey',
  'Spice Powders & Masala Blends', 'Millets & Millet Products',
  'Edible Oils', 'Pickles', 'Pulses & Dals', 'Rava & Semolina',
  'Rice & Rice Products', 'Ready-to-Eat Snacks', 'Salt', 'Seeds',
  'Whole Spices & Seasonings', 'Jaggery, Sugar & Sweeteners',
  'Coconut Products', 'Healthy Snacks', 'Packaged Foods',
  'Papad & Fryums', 'Food Colours & Additives', 'Baking & Cooking Essentials'
]

export default function Products(props) {
  const {
    products, showInactive, setShowInactive, search, setSearch, filtered,
    loading, error, loadProducts, loadInactiveProducts, openNew, openEdit,
    activateProduct, deactivateProduct, showForm, setShowForm, editingId,
    form, setForm, saveProduct, productUnits, unitForm, setUnitForm,
    addProductUnit, removeProductUnit
  } = props

  const categoryCount = new Set(products.map(p => p.category).filter(Boolean)).size

  return <>
    <section className="content">
      <div className="page-header">
        <button className="primary-btn" onClick={openNew}><Plus size={17} /> Add product</button>
      </div>
      <div className="stats-row">
        <Stat icon={Package} label="Total products" value={products.length} />
        <Stat icon={Tags} label="Product categories" value={categoryCount} />
      </div>
      <div className="panel">
        <div className="table-toolbar">
          <div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by product, SKU or category..."/></div>
          <div style={{display:'flex',gap:'10px'}}>
            <button className="secondary-btn" onClick={()=>showInactive?loadInactiveProducts():loadProducts()}><RefreshCw size={15}/> Refresh</button>
            <button className="secondary-btn" onClick={async()=>{
              const next=!showInactive
              setSearch('')
              if(next) await loadInactiveProducts(); else await loadProducts()
              setShowInactive(next)
            }}>{showInactive?'Show active products':'Show inactive products'}</button>
          </div>
        </div>
        {error && !showForm && <div className="error-banner">{error}</div>}
        {loading ? <div className="empty-state">Loading products…</div> : <div className="table-wrap">
          <table><thead><tr><th>PRODUCT</th><th>SKU</th><th>CATEGORY</th><th>UNIT</th><th>TOTAL STOCK</th><th>AVAILABLE</th><th>BUY PRICE</th><th>SELL PRICE</th><th>GST</th><th></th></tr></thead>
            <tbody>
              {filtered.map(p=><tr key={p.id}>
                <td><b>{p.name}</b><small className="cell-sub">{p.hsnCode?`HSN ${p.hsnCode}`:'No HSN entered'}</small></td>
                <td>{p.sku}</td><td>{p.category||'—'}</td><td>{p.unit}</td>
                <td>{Number(p.totalStock??0).toLocaleString('en-IN')}</td>
                <td><b>{Number(p.availableStock??0).toLocaleString('en-IN')}</b></td>
                <td>{money(p.purchasePrice)}</td><td><b>{money(p.sellingPrice)}</b></td><td>{p.gstRate}%</td>
                <td><button className="text-btn" onClick={()=>openEdit(p)}>Edit</button>
                  {showInactive
                    ? <button type="button" className="text-btn" style={{color:'#15803d',marginLeft:'10px'}} onClick={()=>activateProduct(p)}>Activate</button>
                    : <button type="button" className="text-btn" style={{color:'#dc2626',marginLeft:'10px'}} onClick={()=>deactivateProduct(p)}>Deactivate</button>}
                </td>
              </tr>)}
              {filtered.length===0 && <tr><td colSpan="10"><div className="empty-state">{products.length?'No matching products.':'No products yet. Add your first product to get started.'}</div></td></tr>}
            </tbody>
          </table>
        </div>}
      </div>
    </section>

    {showForm && <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowForm(false)}>
      <div className="modal">
        <div className="modal-head"><div><div className="eyebrow">PRODUCT MASTER</div><h2>{editingId?'Edit product':'Add new product'}</h2></div><button className="close-btn" onClick={()=>setShowForm(false)}>×</button></div>
        <form onSubmit={saveProduct}>
          <div className="form-grid">
            <Field label="Product name *"><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Groundnut Oil 1L"/></Field>
            <Field label="SKU / Product code *"><input required value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} placeholder="e.g. OIL-GN-001"/></Field>
            <Field label="Category"><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Select category</option>{categories.map(c=><option key={c}>{c}</option>)}</select></Field>
            <Field label="Unit *"><select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}>{['pcs','kg','g','litre','ml','packet','box','dozen'].map(u=><option key={u}>{u}</option>)}</select></Field>
            {!editingId && <Field label="Opening stock"><input type="number" min="0" step="0.001" value={form.availableStock} onChange={e=>setForm({...form,availableStock:e.target.value})}/></Field>}
            <Field label="Purchase price (₹) *"><input type="number" min="0" step="0.01" required value={form.purchasePrice} onChange={e=>setForm({...form,purchasePrice:e.target.value})}/></Field>
            <Field label="Selling price (₹) *"><input type="number" min="0" step="0.01" required value={form.sellingPrice} onChange={e=>setForm({...form,sellingPrice:e.target.value})}/></Field>
            <Field label="GST rate (%) *"><select value={form.gstRate} onChange={e=>setForm({...form,gstRate:e.target.value})}>{['0','0.1','0.25','1.5','3','5','12','18','28'].map(r=><option key={r} value={r}>{r}%</option>)}</select></Field>
            <Field label="HSN code"><input value={form.hsnCode} onChange={e=>setForm({...form,hsnCode:e.target.value})} placeholder="Enter applicable HSN"/></Field>
          </div>
          {editingId && <p style={{fontSize:'13px',color:'#64748b',margin:'8px 0'}}>Stock is changed from the Inventory page, so every change is recorded in the movement log.</p>}
          {editingId && <div className="unit-section">
            <h3>Extra units</h3>
            <p className="unit-hint">The base unit above is used for stock. Add other units (e.g. box, carton) with how many base units each contains.</p>
            {productUnits.length > 0 && <table className="unit-table"><thead><tr><th>Unit</th><th>Used for</th><th>Base qty</th><th></th></tr></thead><tbody>
              {productUnits.map(u => <tr key={u.id}><td>{u.unitName}</td><td>{u.unitType}</td><td>{u.baseQuantity} {form.unit}</td><td><button type="button" className="secondary-btn" onClick={()=>removeProductUnit(u.id)}>Remove</button></td></tr>)}
            </tbody></table>}
            <div className="form-grid">
              <Field label="Unit name"><input value={unitForm.unitName} onChange={e=>setUnitForm({...unitForm,unitName:e.target.value})} placeholder="e.g. Box"/></Field>
              <Field label="Used for"><select value={unitForm.unitType} onChange={e=>setUnitForm({...unitForm,unitType:e.target.value})}><option value="BOTH">Purchase & sale</option><option value="PURCHASE">Purchase only</option><option value="SALE">Sale only</option></select></Field>
              <Field label={`Base units per 1 ${form.unit||'unit'}`}><input type="number" min="0.000001" step="0.000001" value={unitForm.baseQuantity} onChange={e=>setUnitForm({...unitForm,baseQuantity:e.target.value})}/></Field>
            </div>
            <button type="button" className="secondary-btn" onClick={addProductUnit} disabled={!unitForm.unitName.trim()}>Add unit</button>
          </div>}
          {error&&<div className="error-banner">{error}</div>}
          <div className="modal-actions"><button type="button" className="secondary-btn" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-btn" type="submit">Save product</button></div>
        </form>
      </div>
    </div>}
  </>
}
