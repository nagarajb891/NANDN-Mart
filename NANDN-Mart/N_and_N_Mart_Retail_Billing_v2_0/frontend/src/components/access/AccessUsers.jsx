import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Search, ShieldCheck, UserCheck, Users } from 'lucide-react'
import Stat from '../Stat'
import Field from '../Field'
import { formatDateTime, requestJson } from './accessApi'

const emptyForm = { fullName: '', mobile: '', email: '', username: '', password: '', roleId: '', active: true }

const roleNames = user => (user.roles || []).map(role => role.name).join(', ')

export default function AccessUsers() {
  const [users, setUsers] = useState([])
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
      const [userList, roleList] = await Promise.all([requestJson('/api/users'), requestJson('/api/roles')])
      setUsers(userList)
      setRoles(roleList.filter(role => role.active !== false))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => users.filter(user =>
    `${user.fullName} ${user.username} ${user.email || ''} ${roleNames(user)}`.toLowerCase().includes(search.toLowerCase())
  ), [users, search])

  const activeCount = users.filter(user => user.active).length

  function openNew() {
    setForm({ ...emptyForm, roleId: roles[0] ? String(roles[0].id) : '' })
    setEditing('new')
    setError('')
  }

  function openEdit(user) {
    setForm({
      fullName: user.fullName || '',
      mobile: user.mobile || '',
      email: user.email || '',
      username: user.username || '',
      password: '',
      roleId: user.roles?.[0] ? String(user.roles[0].id) : '',
      active: Boolean(user.active),
    })
    setEditing(user)
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const profile = { fullName: form.fullName.trim(), mobile: form.mobile.trim(), email: form.email.trim(), username: form.username.trim() }
    const roleIds = form.roleId ? [Number(form.roleId)] : []
    try {
      if (editing === 'new') {
        await requestJson('/api/users', { method: 'POST', body: { ...profile, password: form.password, active: form.active, roleIds } })
      } else {
        await requestJson(`/api/users/${editing.id}`, { method: 'PUT', body: { ...profile, password: form.password || undefined } })
        await requestJson(`/api/users/${editing.id}/roles`, { method: 'PUT', body: { roleIds } })
        if (form.active !== Boolean(editing.active)) {
          await requestJson(`/api/users/${editing.id}/status`, { method: 'PATCH', body: { active: form.active } })
        }
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(user) {
    const verb = user.active ? 'deactivate' : 'activate'
    if (!window.confirm(`Are you sure you want to ${verb} ${user.fullName}?`)) return
    try {
      setError('')
      await requestJson(`/api/users/${user.id}/status`, { method: 'PATCH', body: { active: !user.active } })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  return <>
    <div className="page-header">
      <button className="primary-btn" onClick={openNew}><Plus size={17} /> Add user</button>
    </div>
    <div className="stats-row">
      <Stat icon={Users} label="Total users" value={users.length} />
      <Stat icon={UserCheck} label="Active users" value={activeCount} />
      <Stat icon={ShieldCheck} label="Active roles" value={roles.length} />
    </div>
    <div className="panel">
      <div className="table-toolbar">
        <div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, username, email or role..." /></div>
        <button className="secondary-btn" onClick={load}><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && !editing && <div className="error-banner">{error}</div>}
      {loading ? <div className="empty-state">Loading users…</div> : <div className="table-wrap">
        <table>
          <thead><tr><th>USER</th><th>USERNAME</th><th>ROLE</th><th>STATUS</th><th>LAST LOGIN</th><th></th></tr></thead>
          <tbody>
            {filtered.map(user => <tr key={user.id}>
              <td><b>{user.fullName}</b><small className="cell-sub">{user.email || 'No email'}</small></td>
              <td>{user.username}</td>
              <td>{roleNames(user) || '—'}</td>
              <td><span className={`tag ${user.active ? 'green' : ''}`}>{user.active ? 'ACTIVE' : 'INACTIVE'}</span></td>
              <td>{formatDateTime(user.lastLoginAt, 'Never')}</td>
              <td>
                <button className="text-btn" onClick={() => openEdit(user)}>Edit</button>
                <button type="button" className="text-btn" style={{ color: user.active ? '#dc2626' : '#15803d', marginLeft: '10px' }} onClick={() => toggleStatus(user)}>
                  {user.active ? 'Deactivate' : 'Activate'}
                </button>
              </td>
            </tr>)}
            {filtered.length === 0 && <tr><td colSpan="6"><div className="empty-state">{users.length ? 'No matching users.' : 'No users yet. Add your first user to get started.'}</div></td></tr>}
          </tbody>
        </table>
      </div>}
    </div>

    {editing && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setEditing(null)}>
      <div className="modal">
        <div className="modal-head"><div><div className="eyebrow">ACCESS MANAGEMENT</div><h2>{editing === 'new' ? 'Add new user' : 'Edit user'}</h2></div><button className="close-btn" onClick={() => setEditing(null)}>×</button></div>
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Full name *"><input required value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Ramesh Kumar" /></Field>
            <Field label="Mobile number"><input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} /></Field>
            <Field label="Email address"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Username *"><input required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label={editing === 'new' ? 'Password *' : 'New password'}>
              <input type="password" required={editing === 'new'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editing === 'new' ? 'Set an initial password' : 'Leave blank to keep current password'} />
            </Field>
            <Field label="Role *">
              <select required value={form.roleId} onChange={e => setForm({ ...form, roleId: e.target.value })}>
                {roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
              </select>
            </Field>
            <Field label="Account status">
              <select value={form.active ? 'active' : 'inactive'} onChange={e => setForm({ ...form, active: e.target.value === 'active' })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>
          {error && <div className="error-banner">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={() => setEditing(null)}>Cancel</button>
            <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save user'}</button>
          </div>
        </form>
      </div>
    </div>}
  </>
}
