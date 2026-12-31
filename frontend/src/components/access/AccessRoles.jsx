import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react'
import Stat from '../Stat'
import Field from '../Field'
import { requestJson } from './accessApi'

const emptyForm = { name: '', description: '' }

export default function AccessRoles() {
  const [roles, setRoles] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setRoles(await requestJson('/api/roles'))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => roles.filter(role =>
    `${role.name} ${role.description || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [roles, search])

  const activeCount = roles.filter(role => role.active).length
  const assignedUsers = roles.reduce((sum, role) => sum + (role.assignedUserCount || 0), 0)

  function openNew() {
    setForm(emptyForm)
    setEditing('new')
    setError('')
  }

  function openEdit(role) {
    setForm({ name: role.name, description: role.description || '' })
    setEditing(role)
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const body = { name: form.name.trim(), description: form.description.trim() }
    try {
      if (editing === 'new') {
        await requestJson('/api/roles', { method: 'POST', body })
      } else {
        await requestJson(`/api/roles/${editing.id}`, { method: 'PUT', body: { ...body, active: editing.active } })
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function deactivate(role) {
    if (!window.confirm(`Deactivate the "${role.name}" role? Its permissions will stop applying to the users who hold it.`)) return
    try {
      setError('')
      await requestJson(`/api/roles/${role.id}`, { method: 'DELETE' })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const isSystemRole = editing && editing !== 'new' && editing.systemRole

  return <>
    <div className="page-header">
      <button className="primary-btn" onClick={openNew}><Plus size={17} /> Create role</button>
    </div>
    <div className="stats-row">
      <Stat icon={ShieldCheck} label="Total roles" value={roles.length} />
      <Stat icon={ShieldCheck} label="Active roles" value={activeCount} />
      <Stat icon={Users} label="Assigned users" value={assignedUsers} />
    </div>
    <div className="panel">
      <div className="table-toolbar">
        <div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search roles..." /></div>
        <button className="secondary-btn" onClick={load}><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && !editing && <div className="error-banner">{error}</div>}
      {loading ? <div className="empty-state">Loading roles…</div> : <div className="table-wrap">
        <table>
          <thead><tr><th>ROLE</th><th>DESCRIPTION</th><th>ASSIGNED USERS</th><th>STATUS</th><th></th></tr></thead>
          <tbody>
            {filtered.map(role => <tr key={role.id}>
              <td><b>{role.name}</b>{role.systemRole && <small className="cell-sub">System role</small>}</td>
              <td>{role.description || '—'}</td>
              <td>{role.assignedUserCount ?? 0}</td>
              <td><span className={`tag ${role.active ? 'green' : ''}`}>{role.active ? 'ACTIVE' : 'INACTIVE'}</span></td>
              <td>
                <button className="text-btn" onClick={() => openEdit(role)}>Edit</button>
                {role.active && !role.systemRole && <button type="button" className="text-btn" style={{ color: '#dc2626', marginLeft: '10px' }} onClick={() => deactivate(role)}>Deactivate</button>}
              </td>
            </tr>)}
            {filtered.length === 0 && <tr><td colSpan="5"><div className="empty-state">{roles.length ? 'No matching roles.' : 'No roles yet. Create your first role to get started.'}</div></td></tr>}
          </tbody>
        </table>
      </div>}
    </div>

    {editing && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setEditing(null)}>
      <div className="modal">
        <div className="modal-head"><div><div className="eyebrow">ACCESS MANAGEMENT</div><h2>{editing === 'new' ? 'Create role' : 'Edit role'}</h2></div><button className="close-btn" onClick={() => setEditing(null)}>×</button></div>
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Role name *"><input required disabled={isSystemRole} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Store Supervisor" /></Field>
            <Field label="Description"><input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What this role is responsible for" /></Field>
          </div>
          {isSystemRole && <p style={{ fontSize: '11px', color: '#879189', margin: '8px 0 0' }}>System roles keep their name. Permissions are set on the Permissions tab.</p>}
          {error && <div className="error-banner">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={() => setEditing(null)}>Cancel</button>
            <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save role'}</button>
          </div>
        </form>
      </div>
    </div>}
  </>
}
