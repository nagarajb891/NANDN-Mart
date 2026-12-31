import { useState } from 'react'
import { KeyRound, ScrollText, ShieldCheck, Users } from 'lucide-react'
import AccessUsers from './access/AccessUsers'
import AccessRoles from './access/AccessRoles'
import AccessPermissions from './access/AccessPermissions'
import AccessAuditLogs from './access/AccessAuditLogs'
import './access/access.css'

const sections = [
  { id: 'users', label: 'Users', Icon: Users, Screen: AccessUsers },
  { id: 'roles', label: 'Roles', Icon: ShieldCheck, Screen: AccessRoles },
  { id: 'permissions', label: 'Permissions', Icon: KeyRound, Screen: AccessPermissions },
  { id: 'audit', label: 'Audit logs', Icon: ScrollText, Screen: AccessAuditLogs },
]

export default function AccessManagement() {
  const [activeId, setActiveId] = useState('users')
  const { Screen } = sections.find(section => section.id === activeId)

  return <section className="content">
    <div className="access-tabs">
      {sections.map(({ id, label, Icon }) => <button key={id} type="button" className={activeId === id ? 'primary-btn' : 'secondary-btn'} onClick={() => setActiveId(id)}>
        <Icon size={15} /> {label}
      </button>)}
    </div>
    <Screen />
  </section>
}
