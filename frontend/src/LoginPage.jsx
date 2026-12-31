import { useState } from 'react'
import { useAuth } from './auth'
import './LoginPage.css'

export default function LoginPage() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(username.trim(), password)
    } catch (err) {
      setError(err.message || 'Could not sign in. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="login-page">
    <form className="login-card" onSubmit={handleSubmit}>
      <div className="login-brand">N&N</div>
      <h1>Sign in to N&N MART</h1>
      <label className="login-field">
        <span>Username</span>
        <input autoFocus autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required />
      </label>
      <label className="login-field">
        <span>Password</span>
        <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
      </label>
      {error && <p className="login-error" role="alert">{error}</p>}
      <button type="submit" className="login-button" disabled={submitting}>{submitting ? 'Signing in...' : 'Sign in'}</button>
    </form>
  </div>
}
