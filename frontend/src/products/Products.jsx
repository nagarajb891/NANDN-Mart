import { useEffect, useRef, useState } from 'react'
import { Package, Plus, RefreshCw, Search, Tags, FolderCog, X } from 'lucide-react'
import Stat from '../components/Stat'
import Field from '../components/Field'
import Categories from './Categories'
import './Products.css'

export default function Products(props) {
  const {
    products, inactiveProducts, loadInactiveProducts, toggleProductStatus,
    search, setSearch, categories, categoriesLoading, categoriesError, inactiveCategories, refreshCategories,
    loading, error, loadProducts, openNew, openEdit,
    showForm, setShowForm, editingId,
    form, setForm, saveProduct, productUnits, unitForm, setUnitForm,
    addProductUnit, removeProductUnit
  } = props
  const [showCategoryManager, setShowCategoryManager] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [selectedProductId, setSelectedProductId] = useState(null)
  const [categoryLoading, setCategoryLoading] = useState(false)
  const [refreshCategoryError, setRefreshCategoryError] = useState('')
  const [statusBusy, setStatusBusy] = useState(null)
  const [statusError, setStatusError] = useState('')
  const searchAreaRef = useRef(null)

  const allProducts = [...products, ...inactiveProducts]
  const categoryCount = new Set(allProducts.map(p => p.category).filter(Boolean)).size
  const isCategoryLoading = Boolean(categoriesLoading || categoryLoading)
  const categoryProducts = categoryFilter
    ? allProducts.filter(product => String(product.category || '').trim().toLocaleLowerCase().includes(categoryFilter.toLocaleLowerCase()))
    : allProducts
  const query = search.trim().toLocaleLowerCase()
  const suggestions = categoryProducts
    .filter(product => !query || `${product.name || ''} ${product.sku || ''}`.toLocaleLowerCase().includes(query))
    .slice(0, 10)
  const visibleProducts = categoryProducts.filter(product => {
    if (selectedProductId != null) return product.id === selectedProductId
    return !query || `${product.name || ''} ${product.sku || ''}`.toLocaleLowerCase().includes(query)
  })

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!searchAreaRef.current?.contains(event.target)) setSuggestionsOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [])

  useEffect(() => {
    loadInactiveProducts()
  }, [])

  async function refreshCategoryList() {
    setCategoryLoading(true)
    setRefreshCategoryError('')
    try {
      await refreshCategories()
    } catch (refreshError) {
      setRefreshCategoryError(refreshError.message || 'Could not load categories')
    } finally {
      setCategoryLoading(false)
    }
  }

  function chooseSuggestion(product) {
    setSelectedProductId(product.id)
    setSearch(product.name || product.sku || '')
    setSuggestionsOpen(false)
    setHighlightedIndex(-1)
  }

  function clearFilters() {
    setSearch('')
    setSelectedProductId(null)
    setCategoryFilter('')
    setHighlightedIndex(-1)
  }

  function handleSearchKeyDown(event) {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false)
      setHighlightedIndex(-1)
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setSuggestionsOpen(true)
      if (!suggestions.length) return
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setHighlightedIndex(index => index < 0
        ? (direction > 0 ? 0 : suggestions.length - 1)
        : (index + direction + suggestions.length) % suggestions.length)
      return
    }
    if (event.key === 'Enter' && suggestionsOpen) {
      event.preventDefault()
      if (suggestions[highlightedIndex]) chooseSuggestion(suggestions[highlightedIndex])
      else if (suggestions.length === 1) chooseSuggestion(suggestions[0])
    }
  }

  async function changeProductStatus(product) {
    if (product.active && !window.confirm(`Deactivate ${product.name}? It will no longer be available for billing.`)) return
    setStatusBusy(product.id)
    setStatusError('')
    try {
      await toggleProductStatus(product)
    } catch (statusChangeError) {
      setStatusError(statusChangeError.message || 'Could not update product status')
    } finally {
      setStatusBusy(null)
    }
  }

  return <>
    <section className="content">
      <div className="page-header">
        <div className="product-page-actions"><button className="secondary-btn" onClick={() => setShowCategoryManager(true)}><FolderCog size={16}/> Manage categories</button><button className="primary-btn" onClick={openNew}><Plus size={17} /> Add product</button></div>
      </div>
      <div className="stats-row">
        <Stat icon={Package} label="Total products" value={allProducts.length} />
        <Stat icon={Tags} label="Product categories" value={categoryCount} />
      </div>
      <div className="panel">
        <div className="products-filter-row">
          <div className="product-search-area" ref={searchAreaRef}>
            <div className="search-box"><Search size={17}/><input
              value={search}
              onFocus={() => { setSuggestionsOpen(true); setHighlightedIndex(-1) }}
              onClick={() => setSuggestionsOpen(true)}
              onChange={event => { setSearch(event.target.value); setSelectedProductId(null); setHighlightedIndex(-1); setSuggestionsOpen(true) }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search by product name or SKU..."
              role="combobox"
              aria-expanded={suggestionsOpen}
              aria-controls="product-search-suggestions"
              aria-autocomplete="list"
            /></div>
            {suggestionsOpen && <div className="product-search-suggestions" id="product-search-suggestions" role="listbox">
              {suggestions.length ? suggestions.map((product, index) => <button
                type="button"
                key={product.id}
                className={`product-search-suggestion${highlightedIndex === index ? ' highlighted' : ''}`}
                role="option"
                aria-selected={highlightedIndex === index}
                onMouseEnter={() => setHighlightedIndex(index)}
                onMouseDown={event => event.preventDefault()}
                onClick={() => chooseSuggestion(product)}
              ><span>{product.name}</span><small>{product.sku}</small></button>)
                : <div className="product-search-no-results">{query ? 'No matching products found.' : 'No products available in this category.'}</div>}
            </div>}
          </div>
          <label className="product-category-filter"><span>Category</span><input
            list="product-category-options"
            value={categoryFilter}
            onChange={event => { setCategoryFilter(event.target.value === 'All Categories' ? '' : event.target.value); setSelectedProductId(null); setHighlightedIndex(-1) }}
            disabled={isCategoryLoading}
            placeholder="All Categories"
            autoComplete="off"
          /><datalist id="product-category-options">
            <option value="All Categories" />
            {categories.map(category => <option key={category.id} value={category.name} />)}
          </datalist></label>
          <div className="products-filter-actions">
            <button className="secondary-btn" type="button" onClick={clearFilters}><X size={15}/> Clear</button>
            <button className="secondary-btn" type="button" onClick={() => { loadProducts(); loadInactiveProducts(); refreshCategoryList() }} disabled={loading || isCategoryLoading}><RefreshCw size={15}/> Refresh</button>
          </div>
        </div>
        {(categoriesError || refreshCategoryError) && <div className="error-banner">{categoriesError || refreshCategoryError}</div>}
        {statusError && <div className="error-banner">{statusError}</div>}
        {isCategoryLoading && <div className="product-category-hint">Loading categories...</div>}
        {!categories.length && !isCategoryLoading && !categoriesError && <div className="product-category-hint">No active categories are available. Add one from Manage categories.</div>}
        {error && !showForm && <div className="error-banner">{error}</div>}
        {loading ? <div className="empty-state">Loading products…</div> : <div className="table-wrap">
          <table className="products-list-table"><thead><tr><th>PRODUCT</th><th>SKU</th><th>HSN</th><th>CATEGORY</th><th>DESCRIPTION</th><th>BASE UNIT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
            <tbody>
              {visibleProducts.map(p=><tr key={p.id}>
                <td><b>{p.name}</b></td><td>{p.sku}</td><td>{p.hsnCode||'-'}</td><td>{p.category||'-'}</td><td>{p.description||'-'}</td><td>{p.unit}</td>
                <td><span className={`product-status ${p.active ? 'active' : 'inactive'}`}>{p.active ? 'Active' : 'Inactive'}</span></td>
                <td className="product-row-actions"><button type="button" className="text-btn" onClick={()=>openEdit(p)}>Edit</button><button type="button" className={`text-btn ${p.active ? 'product-deactivate' : 'product-activate'}`} disabled={statusBusy === p.id} onClick={() => changeProductStatus(p)}>{statusBusy === p.id ? 'Saving...' : p.active ? 'Deactivate' : 'Activate'}</button></td>
              </tr>)}
              {visibleProducts.length===0 && <tr><td colSpan="8"><div className="empty-state">{allProducts.length?'No products match the selected search and category.':'No products yet. Add your first product to get started.'}</div></td></tr>}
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
            <Field label="Category"><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">No category</option>{categories.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></Field>
            <Field label="Base unit *"><input required maxLength="20" value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})} placeholder="e.g. pcs, kg, litre"/></Field>
            <Field label="HSN code"><input value={form.hsnCode} onChange={e=>setForm({...form,hsnCode:e.target.value})} placeholder="Enter applicable HSN"/></Field>
            <Field label="Barcode"><input maxLength="64" value={form.barcode} onChange={e=>setForm({...form,barcode:e.target.value})} placeholder="Scan or enter barcode"/></Field>
            <Field label="Description"><textarea maxLength="500" rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Optional product details"/></Field>
          </div>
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
    {showCategoryManager && <Categories categories={categories} inactiveCategories={inactiveCategories} refreshCategories={refreshCategories} onClose={() => setShowCategoryManager(false)}/>}
  </>
}
