import { LayoutDashboard, ReceiptText, Package, ShoppingCart, Users, Truck, ChartNoAxesCombined, Settings, Boxes, Wallet, UserRound } from 'lucide-react'
const nav = [['Dashboard', LayoutDashboard], ['Billing / POS', ReceiptText], ['Products', Package], ['Inventory', Boxes], ['Purchases', ShoppingCart], ['Customers', Users], ['Suppliers', Truck], ['Expenses', Wallet], ['Employees', UserRound], ['Reports', ChartNoAxesCombined], ['Settings', Settings]]
export default function MainLayout({ page, onNavigate, children }) {
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">N&N</div><div><b>N&N MART</b><small>RETAIL MANAGEMENT</small></div></div>
      <div className="shop-status"><span className="status-dot" /> Offline-ready workspace</div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(([label, Icon]) => <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} onClick={() => onNavigate(label)}><Icon size={18} /><span>{label}</span></button>)}
      <div className="sidebar-footer"><div className="avatar">A</div><div><b>Administrator</b><small>Local workspace</small></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">N&N MART / WORKSPACE</div><h1>{page}</h1></div><div className="top-actions"><span className="local-pill"><span className="status-dot" /> LOCAL MODE</span><div className="avatar">A</div></div></header>
      {children}
    </main>
  </div>
}
