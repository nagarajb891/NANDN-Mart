import { useEffect, useState } from 'react'
import './Settings.css'

export default function Settings() {
  const [folderPath, setFolderPath] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/settings/invoice-storage')
      .then(async response => {
        const body = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(body.message || 'Could not load settings')
        if (active) setFolderPath(body.path || '')
      })
      .catch(reason => { if (active) setError(reason.message || 'Could not load settings') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/settings/invoice-storage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: folderPath.trim() })
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.message || 'Could not save the invoice folder')
      setFolderPath(body.path)
      setMessage('Invoice folder saved. New PDFs will be stored there.')
    } catch (reason) {
      setError(reason.message || 'Could not save the invoice folder')
    } finally {
      setSaving(false)
    }
  }

  return <section className="content settings-page">
    <div className="panel settings-card">
      <div className="settings-card-heading">
        <div>
          <h2>Invoice PDF storage</h2>
          <p>Choose the main folder where printed bills and tax invoices are saved.</p>
        </div>
      </div>
      {error && <div className="error-banner settings-feedback" role="alert">{error}</div>}
      {message && <div className="success-banner settings-feedback" role="status">{message}</div>}
      <form className="settings-form" onSubmit={save}>
        <label htmlFor="invoice-storage-path">Main folder path</label>
        <input
          id="invoice-storage-path"
          type="text"
          value={folderPath}
          onChange={event => setFolderPath(event.target.value)}
          placeholder="C:\\NNMart\\Invoices"
          disabled={loading || saving}
          required
        />
        <p className="settings-help">PDFs are organized automatically as <code>year / month / day</code>, based on the invoice creation date. The folder is created if it does not exist.</p>
        <div className="settings-actions">
          <button type="submit" className="primary-btn" disabled={loading || saving || !folderPath.trim()}>
            {loading ? 'Loading settings...' : saving ? 'Saving...' : 'Save folder'}
          </button>
        </div>
      </form>
    </div>
  </section>
}
