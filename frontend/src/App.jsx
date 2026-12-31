import { useEffect, useState } from 'react'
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
import CustomerReturns from './customers/CustomerReturns'
import Expenses from './expenses/Expenses'
import AccessManagement from './components/AccessManagement'
import PlaceholderPage from './components/PlaceholderPage'

const initialForm = { sku:'', name:'', category:'', description:'', barcode:'', unit:'pcs', minimumStock:'0', purchasePrice:'0', sellingPrice:'0', gstRate:'0', hsnCode:'' }

const pagePaths = {
  Dashboard: '/dashboard', 'Billing / POS': '/billing', Products: '/products',
  Inventory: '/inventory', Purchases: '/purchases', 'Customer Returns': '/customer-returns',
  Customers: '/customers', Payments: '/payments', Suppliers: '/suppliers',
  Expenses: '/expenses', Employees: '/employees', Access: '/access',
  Reports: '/reports', Settings: '/settings',
}
const pageFromPath = pathname => Object.keys(pagePaths).find(label => pagePaths[label] === pathname.replace(/\/$/, '')) || 'Dashboard'

export default function App() {
  const { can } = useAuth()
  const [page,setPage]=useState(() => pageFromPath(window.location.pathname))
  const [products,setProducts]=useState([])
  const [supplierCount,setSupplierCount]=useState(0)
  const [inactiveProducts,setInactiveProducts]=useState([])
  const [categories,setCategories]=useState([])
  const [inactiveCategories,setInactiveCategories]=useState([])
  const [categoriesLoading,setCategoriesLoading]=useState(true)
  const [categoriesError,setCategoriesError]=useState('')
  const [search,setSearch]=useState('')
  const [showForm,setShowForm]=useState(false)
  const [form,setForm]=useState(initialForm)
  const [editingId,setEditingId]=useState(null)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const [productUnits,setProductUnits]=useState([])
  const [unitForm,setUnitForm]=useState({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''})
  const [adjustment,setAdjustment]=useState({productId:'',direction:'ADD',quantity:'',reason:'',performedBy:'Administrator'})
  const [inventoryUnits,setInventoryUnits]=useState([])
  const [selectedUnitId,setSelectedUnitId]=useState('BASE')
  const [inventoryMessage,setInventoryMessage]=useState('')
  const [movements,setMovements]=useState([])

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
  async function loadCategories() {
    setCategoriesLoading(true);setCategoriesError('')
    try {
      const [activeResponse,inactiveResponse]=await Promise.all([fetch('/api/categories'),fetch('/api/categories/inactive')])
      if(!activeResponse.ok||!inactiveResponse.ok) throw new Error('Could not load categories')
      const [active,inactive]=await Promise.all([activeResponse.json(),inactiveResponse.json()])
      setCategories(active);setInactiveCategories(inactive)
    } catch (categoryLoadError) {
      setCategoriesError(categoryLoadError.message || 'Could not load categories')
      throw categoryLoadError
    } finally {
      setCategoriesLoading(false)
    }
  }
  async function loadMovements() {
    try { const r=await fetch('/api/inventory/movements'); if(!r.ok) throw new Error('Could not load stock movements'); setMovements(await r.json()) }
    catch(e){setInventoryMessage(e.message)}
  }
  useEffect(()=>{loadProducts();loadSuppliers();loadCategories().catch(e=>setError(e.message))},[])
  useEffect(()=>{const onPop=()=>setPage(pageFromPath(window.location.pathname));window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[])
  function openNew(){setEditingId(null);setForm(initialForm);setProductUnits([]);setUnitForm({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''});setShowForm(true);setError('')}
  async function openEdit(p){
    setEditingId(p.id);setProductUnits([]);setUnitForm({unitName:'',unitType:'BOTH',baseQuantity:'1',purchasePrice:'',sellingPrice:''})
    try{const r=await fetch(`/api/products/${p.id}/units`);if(r.ok)setProductUnits(await r.json())}catch{}
    const category=categories.find(c=>c.name.toLowerCase()===String(p.category||'').trim().toLowerCase())?.name||p.category||''
    setForm({sku:p.sku,name:p.name,category,description:p.description||'',barcode:p.barcode||'',unit:p.unit,minimumStock:p.minimumStock??'0',purchasePrice:p.purchasePrice,sellingPrice:p.sellingPrice,gstRate:p.gstRate,hsnCode:p.hsnCode||''})
    setShowForm(true);setError('')
  }
  async function saveProduct(e){
    e.preventDefault();setError('')
    const payload={...form,sku:form.sku.trim(),name:form.name.trim(),hsnCode:form.hsnCode.trim(),purchasePrice:Number(form.purchasePrice),sellingPrice:Number(form.sellingPrice),gstRate:Number(form.gstRate)}
    try{
      const r=await fetch(editingId?`/api/products/${editingId}`:'/api/products',{method:editingId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
      if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message||`Save failed (${r.status})`)}
      setShowForm(false);setForm(initialForm);setEditingId(null);await loadProducts()
    }catch(e){setError(e.message)}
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
      setInventoryMessage('Stock adjustment saved.');setAdjustment({productId:'',direction:'ADD',quantity:'',reason:'',performedBy:'Administrator'});setInventoryUnits([]);setSelectedUnitId('BASE');await loadProducts();await loadMovements()
    }catch{setInventoryMessage('Could not reach the server. Is the backend running?')}
  }
  async function saveInventoryDetails(productId, details){
    const product=[...products,...inactiveProducts].find(p=>p.id===productId)
    if(!product)return {ok:false,message:'Product not found'}
    try{
      const r=await fetch(`/api/products/${productId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({sku:product.sku,name:product.name,category:product.category,description:product.description,barcode:product.barcode,unit:product.unit,minimumStock:Number(details.minimumStock),purchasePrice:Number(details.purchasePrice),sellingPrice:Number(details.sellingPrice),gstRate:Number(details.gstRate),hsnCode:product.hsnCode})})
      if(!r.ok){const b=await r.json().catch(()=>({}));return {ok:false,message:b.message||'Could not save inventory details'}}
      await Promise.all([loadProducts(),loadInactiveProducts()])
      return {ok:true}
    }catch{return {ok:false,message:'Could not reach the server. Is the backend running?'}}
  }
  async function toggleProductStatus(product){
    const method=product.active?'DELETE':'PUT'
    const suffix=product.active?'': '/activate'
    const r=await fetch(`/api/products/${product.id}${suffix}`,{method})
    if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.message||'Could not update product status')}
    await Promise.all([loadProducts(),loadInactiveProducts()])
  }
  async function refreshCategories(){await loadCategories();await loadProducts()}
  function navigate(label){setPage(label);window.history.pushState({},'',pagePaths[label]||'/dashboard');setShowForm(false);if(label==='Inventory'){loadMovements();loadProducts();loadInactiveProducts()}}

  return <MainLayout page={page} onNavigate={navigate}>
    {!canOpenPage(page, can) ? <AccessDenied page={page} onNavigate={navigate}/> : <>
    {page==='Dashboard'&&<Dashboard products={products} supplierCount={supplierCount} onNavigate={navigate}/>}
    {page==='Products'&&<Products products={products} inactiveProducts={inactiveProducts} loadInactiveProducts={loadInactiveProducts} toggleProductStatus={toggleProductStatus} categories={categories} categoriesLoading={categoriesLoading} categoriesError={categoriesError} inactiveCategories={inactiveCategories} refreshCategories={refreshCategories} search={search} setSearch={setSearch} loading={loading} error={error} loadProducts={loadProducts} openNew={openNew} openEdit={openEdit} showForm={showForm} setShowForm={setShowForm} editingId={editingId} form={form} setForm={setForm} saveProduct={saveProduct} productUnits={productUnits} unitForm={unitForm} setUnitForm={setUnitForm} addProductUnit={addProductUnit} removeProductUnit={removeProductUnit}/>}
    {page==='Inventory'&&<Inventory products={products} inactiveProducts={inactiveProducts} movements={movements} loadProducts={loadProducts} loadInactiveProducts={loadInactiveProducts} loadMovements={loadMovements} adjustment={adjustment} setAdjustment={setAdjustment} inventoryUnits={inventoryUnits} setInventoryUnits={setInventoryUnits} selectedUnitId={selectedUnitId} setSelectedUnitId={setSelectedUnitId} saveAdjustment={saveAdjustment} saveInventoryDetails={saveInventoryDetails} inventoryMessage={inventoryMessage}/>}
    {page==='Suppliers'&&<Suppliers/>}
    {page==='Customers'&&<Customers/>}
    {page==='Payments'&&<Payments/>}
    {page==='Purchases'&&<Purchases/>}
    {page==='Billing / POS'&&<Billing/>}
    {page==='Customer Returns'&&<CustomerReturns/>}
    {page==='Expenses'&&<Expenses/>}
    {page==='Access'&&<AccessManagement/>}
    {!['Dashboard','Billing / POS','Products','Inventory','Suppliers','Purchases','Customers','Payments','Customer Returns','Expenses','Access'].includes(page)&&<PlaceholderPage page={page} onNavigate={navigate}/>}
    </>}
  </MainLayout>
}
