import { useEffect, useMemo, useState } from 'react'
import { KeyRound, Save, ShieldCheck } from 'lucide-react'
import Stat from '../Stat'
import Field from '../Field'
import { ACTION_ORDER, requestJson, toPermissionCodes } from './accessApi'

export default function AccessPermissions() {
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [roleId, setRoleId] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([requestJson('/api/roles'), requestJson('/api/permissions')])
      .then(([roleList, permissionList]) => {
        if (cancelled) return
        setRoles(roleList)
        setPermissions(permissionList)
        setRoleId(roleList[0] ? String(roleList[0].id) : '')
      })
      .catch(e => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!roleId) return
    let cancelled = false
    setError('')
    setMessage('')
    requestJson(`/api/roles/${roleId}/permissions`)
      .then(items => { if (!cancelled) setSelected(new Set(toPermissionCodes(items))) })
      .catch(e => { if (!cancelled) setError(e.message) })
    return () => { cancelled = true }
  }, [roleId])

  // Actions are ordered View, Create, Update, Void, Delete, ... with any unknown action appended.
  const actions = useMemo(() => {
    const present = [...new Set(permissions.map(p => p.action))]
    return [...ACTION_ORDER.filter(a => present.includes(a)), ...present.filter(a => !ACTION_ORDER.includes(a))]
  }, [permissions])

  // One row per module; each cell holds every permission code for that module and action.
  const modules = useMemo(() => {
    const rows = new Map()
    permissions.forEach(p => {
      if (!rows.has(p.module)) rows.set(p.module, {})
      const byAction = rows.get(p.module)
      byAction[p.action] = [...(byAction[p.action] || []), p.code]
    })
    return [...rows.entries()]
  }, [permissions])

  const selectedRole = roles.find(role => String(role.id) === roleId)
  const grantedCount = permissions.filter(p => selected.has(p.code)).length

  function toggle(codes) {
    setMessage('')
    setSelected(current => {
      const next = new Set(current)
      const allOn = codes.every(code => next.has(code))
      codes.forEach(code => (allOn ? next.delete(code) : next.add(code)))
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await requestJson(`/api/roles/${roleId}/permissions`, { method: 'PUT', body: { permissionCodes: [...selected] } })
      setMessage('Permissions saved. Users with this role will see the change after their next page load.')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return <>
    <div className="stats-row">
      <Stat icon={ShieldCheck} label="Roles" value={roles.length} />
      <Stat icon={KeyRound} label="Permissions in catalog" value={permissions.length} />
      <Stat icon={KeyRound} label="Granted to selected role" value={`${grantedCount} of ${permissions.length}`} />
    </div>
    <div className="panel">
      <div className="table-toolbar">
        <Field label="Selected role">
          <select value={roleId} onChange={e => setRoleId(e.target.value)} disabled={!roles.length} style={{ minWidth: '240px' }}>
            {roles.map(role => <option key={role.id} value={role.id}>{role.name}{role.active ? '' : ' (inactive)'}</option>)}
          </select>
        </Field>
        <button className="primary-btn" onClick={save} disabled={!roleId || saving}><Save size={15} /> {saving ? 'Saving…' : 'Save permissions'}</button>
      </div>
      <div className="panel-title">
        <h3>{selectedRole ? `${selectedRole.name} permissions` : 'Module permissions'}</h3>
        <span className="tag green">{grantedCount} granted</span>
      </div>
      {message && <div className="access-success">{message}</div>}
      {error && <div className="error-banner">{error}</div>}
      {loading ? <div className="empty-state">Loading permissions…</div> : <div className="table-wrap">
        <table>
          <thead><tr><th>MODULE</th>{actions.map(action => <th key={action} className="access-matrix-cell">{action.toUpperCase()}</th>)}</tr></thead>
          <tbody>
            {modules.map(([moduleName, byAction]) => <tr key={moduleName}>
              <td><b>{moduleName}</b></td>
              {actions.map(action => {
                const codes = byAction[action]
                if (!codes) return <td key={action} className="access-matrix-cell"><span className="access-na">—</span></td>
                return <td key={action} className="access-matrix-cell">
                  <input type="checkbox" aria-label={`${moduleName} ${action}`} checked={codes.every(code => selected.has(code))} onChange={() => toggle(codes)} />
                </td>
              })}
            </tr>)}
            {modules.length === 0 && <tr><td colSpan="8"><div className="empty-state">No permissions have been defined yet.</div></td></tr>}
          </tbody>
        </table>
      </div>}
    </div>
  </>
}
