import { LayoutDashboard, ReceiptText, Package, ShoppingCart, Users, Truck, ChartNoAxesCombined, Settings, Boxes, Wallet, UserRound, CreditCard, RotateCcw, LogOut } from 'lucide-react'
import { useAuth } from '../auth.jsx'
const pageSubtitles = {
  Products: 'Manage product categories, prices and opening stock quantities.',
  Suppliers: 'Manage your suppliers and their contact information.',
  Customers: 'Manage customers, their credit limits and outstanding balances.',
  Purchases: 'Record supplier purchases, submit them for receiving, and update stock when goods arrive.',
  'Billing / POS': 'Create customer bills from products, record the payment and track the balance.',
  'Customer Returns': 'Record returned goods, preserve return history and update stock by condition.',
  Expenses: 'Record shop expenses, track recurring bills and review monthly reports.',
  Settings: 'Configure where invoice PDFs are saved.',
  Access: 'Add staff and owners, change their roles, and turn their login access on or off.',
}
const nav = [
  { label: 'Dashboard', Icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Billing / POS', Icon: ReceiptText, permission: 'billing.view' },
  { label: 'Products', Icon: Package, permission: 'inventory.products.view' },
  { label: 'Inventory', Icon: Boxes, permission: 'inventory.stock.view' },
  { label: 'Purchases', Icon: ShoppingCart, permission: 'purchases.view' },
  { label: 'Customer Returns', Icon: RotateCcw, permission: 'billing.view' },
  { label: 'Customers', Icon: Users, permission: 'customers.view' },
  { label: 'Payments', Icon: CreditCard, permission: 'billing.view' },
  { label: 'Suppliers', Icon: Truck, permission: 'suppliers.view' },
  { label: 'Expenses', Icon: Wallet, permission: 'expenses.view' },
  { label: 'Employees', Icon: UserRound, permission: null },
  { label: 'Access', Icon: UserRound, permission: 'access.view' },
  { label: 'Reports', Icon: ChartNoAxesCombined, permission: 'reports.operational.view' },
  { label: 'Settings', Icon: Settings, permission: null },
]

export function canOpenPage(label, can) {
  const item = nav.find(entry => entry.label === label)
  return !item || !item.permission || can(item.permission)
}

export default function MainLayout({ page, onNavigate, children }) {
  const subtitle = pageSubtitles[page]
  const { user, can, logout } = useAuth()
  const initial = (user?.displayName || user?.username || 'A').charAt(0).toUpperCase()
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">N&N</div><div><b>N&N MART</b><small>RETAIL MANAGEMENT</small></div></div>
      <div className="shop-status"><span className="status-dot" /> Offline-ready workspace</div>
      <nav className="sidebar-nav" aria-label="Workspace navigation">
        <div className="nav-label">WORKSPACE</div>
        {nav.filter(item => canOpenPage(item.label, can)).map(({ label, Icon }) => <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} onClick={() => onNavigate(label)}><Icon size={18} /><span>{label}</span></button>)}
      </nav>
      <div className="sidebar-footer"><div className="avatar">{initial}</div><div><b>{user?.displayName || 'Signed in'}</b><small>{user?.role === 'OWNER' ? 'Owner' : 'Staff'}</small></div><button type="button" className="sidebar-logout" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">N&N MART / WORKSPACE</div><h1>{page}</h1>{subtitle && <p className="topbar-subtitle">{subtitle}</p>}</div><div className="top-actions"><span className="local-pill"><span className="status-dot" /> LOCAL MODE</span><div className="avatar">{initial}</div></div></header>
      {children}
    </main>
  </div>
}
