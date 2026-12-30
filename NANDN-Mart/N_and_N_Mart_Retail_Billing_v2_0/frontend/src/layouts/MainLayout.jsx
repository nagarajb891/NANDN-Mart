import { LayoutDashboard, ReceiptText, Package, ShoppingCart, Users, Truck, ChartNoAxesCombined, Settings, Boxes, Wallet, UserRound, CreditCard, LogOut } from 'lucide-react'
import { useAuth } from '../auth.jsx'
const pageSubtitles = {
  Products: 'Manage product categories, prices and opening stock quantities.',
  Suppliers: 'Manage your suppliers and their contact information.',
  Customers: 'Manage customers, their credit limits and outstanding balances.',
  Purchases: 'Record supplier purchases, submit them for receiving, and update stock when goods arrive.',
  'Billing / POS': 'Create customer bills from products, record the payment and track the balance.',
  Expenses: 'Record shop expenses, track recurring bills and review monthly reports.',
}
const nav = [['Dashboard', LayoutDashboard], ['Billing / POS', ReceiptText], ['Products', Package], ['Inventory', Boxes], ['Purchases', ShoppingCart], ['Customers', Users], ['Payments', CreditCard], ['Suppliers', Truck], ['Expenses', Wallet], ['Employees', UserRound], ['Reports', ChartNoAxesCombined], ['Settings', Settings]]
export default function MainLayout({ page, onNavigate, children }) {
  const subtitle = pageSubtitles[page]
  const { user, logout } = useAuth()
  const initial = (user?.displayName || user?.username || 'A').charAt(0).toUpperCase()
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">N&N</div><div><b>N&N MART</b><small>RETAIL MANAGEMENT</small></div></div>
      <div className="shop-status"><span className="status-dot" /> Offline-ready workspace</div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(([label, Icon]) => <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} onClick={() => onNavigate(label)}><Icon size={18} /><span>{label}</span></button>)}
      <div className="sidebar-footer"><div className="avatar">{initial}</div><div><b>{user?.displayName || 'Signed in'}</b><small>{user?.role === 'OWNER' ? 'Owner' : 'Staff'}</small></div><button type="button" className="sidebar-logout" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">N&N MART / WORKSPACE</div><h1>{page}</h1>{subtitle && <p className="topbar-subtitle">{subtitle}</p>}</div><div className="top-actions"><span className="local-pill"><span className="status-dot" /> LOCAL MODE</span><div className="avatar">{initial}</div></div></header>
      {children}
    </main>
  </div>
}
