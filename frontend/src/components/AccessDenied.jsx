import { Lock } from 'lucide-react'

export default function AccessDenied({ page, onNavigate }) {
  return <section className="content">
    <div className="panel">
      <div className="empty-state" style={{ padding: '60px 38px' }}>
        <Lock size={28} style={{ color: '#87958b', marginBottom: '12px' }} />
        <div><b>You don't have access to {page}.</b></div>
        <p style={{ margin: '8px 0 18px' }}>Ask an owner or admin to grant the permission for this section.</p>
        <button className="secondary-btn" onClick={() => onNavigate('Dashboard')}>Go to Dashboard</button>
      </div>
    </div>
  </section>
}
