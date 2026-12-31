import { useEffect, useMemo, useState } from 'react'
import MainLayout, { canOpenPage } from './layouts/MainLayout'
import { useAuth } from './auth.jsx'
import AccessDenied from './components/AccessDenied'
import Dashboard from './dashboard/Dashboard'
import Products from './products/Products'
import Inventory from './inventory/Inventory'
import Suppliers from './suppliers/Suppliers'
import Customers from './customers/Customers'
import Payments from './customers/Payments'
import Purchases from './purchases/Purchases'
import Billing from './billing/Billing'
import Expenses from './expenses/Expenses'
import AccessManagement from './components/AccessManagement'
import PlaceholderPage from './components/PlaceholderPage'

const initialForm = { sku:'', name:'', category:'', unit:'pcs', purchasePrice:'0', sellingPrice:'0', gstRate:'0', hsnCode:'', availableStock:'0' }

const pagePaths = {
  Dashboard: '/dashboard',
  'Billing / POS': '/billing',
  Products: '/products',
  Inventory: '/inventory',
  Purchases: '/purchases',
  Customers: '/customers',
  Payments: '/payments',
  Suppliers: '/suppliers',
  Expenses: '/expenses',
  Access: '/access',
  Reports: '/reports',
  Settings: '/settings',
}
const pageFromPath = pathname => Object.keys(pagePaths).find(label => pagePaths[label] === pathname.replace(/\/$/, '')) || 'Dashboard'

export default function App() {
  const { can } = useAuth()
  const [page,setPage]=useState(() => pageFromPath(window.location.pathname))
  const [products,setProducts]=useState([])
  const [supplierCount,setSupplierCount]=useState(0)
  const [inactiveProducts,setInactiveProducts]=useState([])
  const [showInactive,setShowInactive]=useState(false)
  const [search,setSearch]=useState('')
  const [showForm,setShowForm]=useState(false)
  const [form,setForm]=useState(initialForm)
  const [editingId,setEditingId]=useState(null)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const [productUnits,setProductUnits]=useState([])
  const [unitForm,setUnitForm]=useState({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''})
  const [adjustment,setAdjustment]=useState({productId:'',direction:'ADD',quantity:'',reason:''})
  const [inventoryUnits,setInventoryUnits]=useState([])
  const [selectedUnitId,setSelectedUnitId]=useState('BASE')
  const [inventoryMessage,setInventoryMessage]=useState('')
  const [movements,setMovements]=useState([])
  const [movementProductId,setMovementProductId]=useState('')

  async function loadProducts() {
    setLoading(true); setError('')
    try { const r=await fetch('/api/products'); if(!r.ok) throw new Error('Could not load products. Is the backend running?'); setProducts(await r.json()) }
    catch(e){setError(e.message)} finally{setLoading(false)}
  }
  async function loadSuppliers() {
    try { const r=await fetch('/api/suppliers'); if(!r.ok) throw new Error('Could not load suppliers'); setSupplierCount((await r.json()).length) }
    catch(e){console.error('Supplier loading error:',e)}
  }
  async function loadInactiveProducts() {
    try { const r=await fetch('/api/products/inactive'); if(!r.ok) throw new Error('Could not load inactive products'); setInactiveProducts(await r.json()) }
    catch(e){setError(e.message)}
  }
  async function loadMovements(productId=movementProductId) {
    try { setMovementProductId(productId); const r=await fetch(`/api/inventory/movements${productId?`?productId=${productId}`:''}`); if(!r.ok) throw new Error('Could not load stock movements'); setMovements(await r.json()) }
    catch(e){setInventoryMessage(e.message)}
  }
  useEffect(()=>{loadProducts();loadSuppliers()},[])
  const filtered=useMemo(()=>{const source=showInactive?inactiveProducts:products;return source.filter(p=>`${p.name} ${p.sku} ${p.category||''}`.toLowerCase().includes(search.toLowerCase()))},[products,inactiveProducts,showInactive,search])

  function openNew(){setEditingId(null);setForm(initialForm);setProductUnits([]);setUnitForm({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''});setShowForm(true);setError('')}
  async function openEdit(p){
    setEditingId(p.id);setProductUnits([]);setUnitForm({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''})
    try{const r=await fetch(`/api/products/${p.id}/units`);if(r.ok)setProductUnits(await r.json())}catch{}
    setForm({sku:p.sku,name:p.name,category:p.category||'',unit:p.unit,purchasePrice:p.purchasePrice,sellingPrice:p.sellingPrice,gstRate:p.gstRate,hsnCode:p.hsnCode||'',availableStock:'0'})
    setShowForm(true);setError('')
  }
  async function saveProduct(e){
    e.preventDefault();setError('')
    const {availableStock:openingStock,...formFields}=form
    const payload={...formFields,sku:form.sku.trim(),name:form.name.trim(),hsnCode:form.hsnCode.trim(),purchasePrice:Number(form.purchasePrice),sellingPrice:Number(form.sellingPrice),gstRate:Number(form.gstRate),...(editingId?{}:{availableStock:Number(openingStock)})}
    try{
      const r=await fetch(editingId?`/api/products/${editingId}`:'/api/products',{method:editingId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
      if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message||`Save failed (${r.status})`)}
      setShowForm(false);setForm(initialForm);setEditingId(null);await(showInactive?loadInactiveProducts():loadProducts())
    }catch(e){setError(e.message)}
  }
  async function deactivateProduct(p){
    if(!window.confirm(`Are you sure you want to deactivate "${p.name}"?`))return
    try{setError('');const r=await fetch(`/api/products/${p.id}`,{method:'DELETE'});if(!r.ok)throw new Error(`Deactivation failed (${r.status})`);await loadProducts()}catch(e){setError(e.message)}
  }
  async function activateProduct(p){
    if(!window.confirm(`Are you sure you want to activate "${p.name}"?`))return
    try{setError('');const r=await fetch(`/api/products/${p.id}/activate`,{method:'PUT'});if(!r.ok)throw new Error(`Activation failed (${r.status})`);await loadInactiveProducts();await loadProducts()}catch(e){setError(e.message)}
  }
  async function addProductUnit(){
    if(!editingId)return
    const r=await fetch(`/api/products/${editingId}/units`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...unitForm,baseQuantity:Number(unitForm.baseQuantity),purchasePrice:unitForm.purchasePrice===''?null:Number(unitForm.purchasePrice),sellingPrice:unitForm.sellingPrice===''?null:Number(unitForm.sellingPrice)})})
    if(!r.ok){const b=await r.json().catch(()=>({}));setError(b.message||'Could not save unit');return}
    setProductUnits(await(await fetch(`/api/products/${editingId}/units`)).json())
    setUnitForm({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''});setError('')
  }
  async function removeProductUnit(unitId){
    const r=await fetch(`/api/products/${editingId}/units/${unitId}`,{method:'DELETE'})
    if(!r.ok){setError('Could not remove unit');return}
    setProductUnits(current=>current.filter(u=>u.id!==unitId))
  }
  async function saveAdjustment(e){
    e.preventDefault();setInventoryMessage('')
    try{
      const unit=inventoryUnits.find(u=>String(u.id)===selectedUnitId)
      const multiplier=selectedUnitId==='BASE'?1:Number(unit?.baseQuantity||1)
      const quantity=Number((Number(adjustment.quantity)*multiplier).toFixed(3))
      const r=await fetch('/api/inventory/adjustments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...adjustment,productId:Number(adjustment.productId),quantity})})
      if(!r.ok){const b=await r.json().catch(()=>({}));setInventoryMessage(b.message||'Adjustment failed');return}
      setInventoryMessage('Stock adjustment saved.');setAdjustment({productId:'',direction:'ADD',quantity:'',reason:''});setInventoryUnits([]);setSelectedUnitId('BASE');await loadProducts();await loadMovements()
    }catch{setInventoryMessage('Could not reach the server. Is the backend running?')}
  }
  function navigate(label){setPage(label);window.history.pushState({},'',pagePaths[label]||'/dashboard');setShowForm(false);if(label==='Inventory'){loadMovements();loadProducts()}}
  useEffect(()=>{const onPop=()=>setPage(pageFromPath(window.location.pathname));window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[])

  const blocked = !canOpenPage(page, can)

  return <MainLayout page={page} onNavigate={navigate}>
    {blocked ? <AccessDenied page={page} onNavigate={navigate}/> : <>
    {page==='Dashboard'&&<Dashboard onNavigate={navigate}/>}
    {page==='Products'&&<Products products={products} showInactive={showInactive} setShowInactive={setShowInactive} search={search} setSearch={setSearch} filtered={filtered} loading={loading} error={error} loadProducts={loadProducts} loadInactiveProducts={loadInactiveProducts} openNew={openNew} openEdit={openEdit} activateProduct={activateProduct} deactivateProduct={deactivateProduct} showForm={showForm} setShowForm={setShowForm} editingId={editingId} form={form} setForm={setForm} saveProduct={saveProduct} productUnits={productUnits} unitForm={unitForm} setUnitForm={setUnitForm} addProductUnit={addProductUnit} removeProductUnit={removeProductUnit}/>}
    {page==='Inventory'&&<Inventory products={products} movements={movements} loadProducts={loadProducts} loadMovements={loadMovements} movementProductId={movementProductId} adjustment={adjustment} setAdjustment={setAdjustment} inventoryUnits={inventoryUnits} setInventoryUnits={setInventoryUnits} selectedUnitId={selectedUnitId} setSelectedUnitId={setSelectedUnitId} saveAdjustment={saveAdjustment} inventoryMessage={inventoryMessage}/>}
    {page==='Suppliers'&&<Suppliers/>}
    {page==='Customers'&&<Customers/>}
    {page==='Payments'&&<Payments/>}
    {page==='Purchases'&&<Purchases/>}
    {page==='Billing / POS'&&<Billing/>}
    {page==='Expenses'&&<Expenses/>}
    {page==='Access'&&<AccessManagement/>}
    {!['Dashboard','Billing / POS','Products','Inventory','Suppliers','Purchases','Customers','Payments','Expenses','Access'].includes(page)&&<PlaceholderPage page={page} onNavigate={navigate}/>}
    </>}
  </MainLayout>
}
