import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, ScrollText, Search } from 'lucide-react'
import { formatDateTime, requestJson } from './accessApi'

const summarize = value => (value == null ? '—' : JSON.stringify(value))

export default function AccessAuditLogs() {
  const [logs, setLogs] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setLogs(await requestJson('/api/access-audit-logs'))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => logs.filter(log =>
    `${log.username || ''} ${log.action} ${log.resource || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [logs, search])

  return <div className="panel">
    <div className="table-toolbar">
      <div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by user, action or resource..." /></div>
      <button className="secondary-btn" onClick={load}><RefreshCw size={15} /> Refresh</button>
    </div>
    {error && <div className="error-banner">{error}</div>}
    {loading ? <div className="empty-state">Loading audit logs…</div> : <div className="table-wrap">
      <table>
        <thead><tr><th>WHEN</th><th>BY</th><th>ACTION</th><th>RESOURCE</th><th>CHANGE</th></tr></thead>
        <tbody>
          {filtered.map(log => <tr key={log.id}>
            <td>{formatDateTime(log.createdAt)}</td>
            <td><b>{log.username || 'System'}</b></td>
            <td>{log.action}</td>
            <td>{log.resource || '—'}</td>
            <td style={{ whiteSpace: 'normal', minWidth: '280px' }}>
              <span className="cell-sub">From: {summarize(log.oldValue)}</span>
              <span className="cell-sub">To: {summarize(log.newValue)}</span>
            </td>
          </tr>)}
          {filtered.length === 0 && <tr><td colSpan="5"><div className="empty-state">{logs.length ? 'No matching events.' : 'No access changes recorded yet.'}</div></td></tr>}
        </tbody>
      </table>
    </div>}
  </div>
}
