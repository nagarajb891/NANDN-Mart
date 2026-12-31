import { LayoutDashboard, IndianRupee, ReceiptText, Package, Truck } from 'lucide-react'
import Stat from '../components/Stat'
import './Dashboard.css'
export default function Dashboard({ products, supplierCount, onNavigate }) {
  return <section className="content">
    <div className="welcome-card"><div><div className="welcome-kicker">YOUR SHOP. YOUR CONTROL.</div><h2>Welcome to N&N Mart</h2><p>Your offline retail workspace is ready for the first setup steps.</p></div><div className="welcome-icon"><LayoutDashboard size={42} /></div></div>
    <div className="stats-row"><Stat icon={IndianRupee} label="Today's sales" value="₹0.00" /><Stat icon={ReceiptText} label="Bills today" value="0" /><Stat icon={Package} label="Active products" value={products.length} /><Stat icon={Truck} label="Active suppliers" value={supplierCount} /></div>
    <div className="dashboard-grid">
      <div className="panel"><div className="panel-title"><h3>Getting started</h3><span className="tag">SETUP</span></div>
        <div className="check-row"><span className="check-number">01</span><div><b>Add your products</b><small>Create product names, SKU, units, prices and GST rates.</small></div><button className="text-btn" onClick={() => onNavigate('Products')}>Open</button></div>
        <div className="check-row"><span className="check-number">02</span><div><b>Set up suppliers and purchases</b><small>Record supplier details and opening stock.</small></div><span className="coming">NEXT</span></div>
        <div className="check-row"><span className="check-number">03</span><div><b>Configure billing</b><small>Set invoice series, business tax details and payment modes.</small></div><span className="coming">NEXT</span></div>
      </div>
      <div className="panel"><div className="panel-title"><h3>System status</h3><span className="tag green">LOCAL</span></div><div className="system-row"><span>Frontend</span><b className="good">Running</b></div><div className="system-row"><span>Backend API</span><b className="good">Connected if products load</b></div><div className="system-row"><span>Database</span><b>PostgreSQL</b></div><div className="system-row"><span>Network</span><b>Shop LAN</b></div></div>
    </div>
  </section>
}
