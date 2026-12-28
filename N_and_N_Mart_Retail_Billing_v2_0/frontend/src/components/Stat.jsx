export default function Stat({ icon: Icon, label, value }) {
  return <div className="stat-card"><div className="stat-icon"><Icon size={19} /></div><div><small>{label}</small><strong>{value}</strong></div></div>
}
