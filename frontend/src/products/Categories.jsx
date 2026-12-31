import { useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import './Categories.css'

export default function Categories({ categories, inactiveCategories, refreshCategories, onClose }) {
  const [showInactive, setShowInactive] = useState(false)
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const rows = useMemo(() => (showInactive ? inactiveCategories : categories).filter(c => c.name.toLowerCase().includes(search.toLowerCase())), [categories, inactiveCategories, search, showInactive])

  function startAdd() { setEditing(null); setName(''); setError('') }
  function startEdit(category) { setEditing(category); setName(category.name); setError('') }

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const response = await fetch(editing ? `/api/categories/${editing.id}` : '/api/categories', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() })
      })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || 'Could not save category') }
      startAdd()
      await refreshCategories()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function setActive(category, active) {
    setError('')
    try {
      const response = await fetch(active ? `/api/categories/${category.id}/activate` : `/api/categories/${category.id}`, { method: active ? 'PUT' : 'DELETE' })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || 'Could not update category status') }
      await refreshCategories()
    } catch (err) { setError(err.message) }
  }

  return <div className="category-overlay" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className="category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title">
      <header className="category-dialog-header"><div><span className="eyebrow">PRODUCT MASTER</span><h2 id="category-dialog-title">Manage categories</h2><p>Categories are shared by products across the application.</p></div><button type="button" className="icon-btn" aria-label="Close category manager" onClick={onClose}><X size={18}/></button></header>
      <div className="category-layout">
        <div className="category-list-panel">
          <div className="category-tools"><label className="category-search"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search categories"/></label><button className="secondary-btn" type="button" onClick={() => setShowInactive(value => !value)}>{showInactive ? 'Show active' : 'Show inactive'}</button></div>
          <div className="category-rows">{rows.map(category => <div className="category-row" key={category.id}><span>{category.name}</span><div><button type="button" className="text-btn" onClick={() => startEdit(category)}>Edit</button>{showInactive ? <button type="button" className="text-btn category-activate" onClick={() => setActive(category, true)}>Activate</button> : <button type="button" className="text-btn category-deactivate" onClick={() => setActive(category, false)}>Deactivate</button>}</div></div>)}{rows.length === 0 && <div className="category-empty">No categories found.</div>}</div>
        </div>
        <form className="category-form" onSubmit={save}><h3>{editing ? 'Edit category' : 'Add category'}</h3><label>Category name<input required maxLength="80" value={name} onChange={event => setName(event.target.value)} placeholder="Enter category name"/></label>{error && <div className="category-error">{error}</div>}<div className="category-form-actions">{editing && <button type="button" className="secondary-btn" onClick={startAdd}>Cancel edit</button>}<button type="submit" className="primary-btn" disabled={busy || !name.trim()}>{editing ? 'Save changes' : <><Plus size={16}/> Add category</>}</button></div></form>
      </div>
    </section>
  </div>
}
