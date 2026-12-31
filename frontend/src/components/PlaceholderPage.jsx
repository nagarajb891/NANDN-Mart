import { Settings } from 'lucide-react'
export default function PlaceholderPage({ page, onNavigate }) {
  return <section className="content"><div className="coming-panel"><div className="coming-icon"><Settings size={30} /></div><h2>{page} module</h2><p>This module is included in the project plan and will be implemented in the next development steps.</p><button className="secondary-btn" onClick={() => onNavigate('Dashboard')}>Back to dashboard</button></div></section>
}
