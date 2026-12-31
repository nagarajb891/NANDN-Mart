import { createContext, useContext, useEffect, useState } from 'react'

const STORAGE_KEY = 'nnmart.auth'
const LOGOUT_EVENT = 'nnmart:logout'

const AuthContext = createContext(null)

function readStoredCredentials() {
  return sessionStorage.getItem(STORAGE_KEY)
}

function isApiRequest(input) {
  const url = typeof input === 'string' ? input : input?.url
  return typeof url === 'string' && url.startsWith('/api')
}

// Wraps window.fetch once so every /api call carries the Basic credentials.
// A 401 from the API ends the session and returns the user to the login page.
export function installAuthFetch() {
  if (window.__nnmartFetchInstalled) return
  window.__nnmartFetchInstalled = true
  const originalFetch = window.fetch.bind(window)

  window.fetch = (input, init = {}) => {
    if (!isApiRequest(input)) return originalFetch(input, init)

    const credentials = readStoredCredentials()
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined))
    if (credentials && !headers.has('Authorization')) headers.set('Authorization', `Basic ${credentials}`)

    return originalFetch(input, { ...init, headers }).then(response => {
      if (response.status === 401 && credentials) {
        sessionStorage.removeItem(STORAGE_KEY)
        window.dispatchEvent(new Event(LOGOUT_EVENT))
      }
      return response
    })
  }
}

// Returns the permission codes for the signed-in user, or null when the
// permissions endpoint is unavailable. The null case falls back to the legacy
// OWNER role for display only; the backend still enforces every request.
async function requestPermissions(headers) {
  try {
    const response = await window.fetch('/api/auth/me/permissions', { headers })
    if (!response.ok) return null
    const body = await response.json()
    return body.map(item => (typeof item === 'string' ? item : item.code))
  } catch {
    return null
  }
}

async function requestSession(credentials) {
  const headers = { Authorization: `Basic ${credentials}` }
  const response = await window.fetch('/api/auth/me', { headers })
  if (!response.ok) throw new Error('Invalid username or password.')
  const user = await response.json()
  const permissions = await requestPermissions(headers)
  return { user, permissions }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(() => Boolean(readStoredCredentials()))
  const user = session?.user ?? null

  useEffect(() => {
    const credentials = readStoredCredentials()
    if (!credentials) return
    requestSession(credentials)
      .then(setSession)
      .catch(() => sessionStorage.removeItem(STORAGE_KEY))
      .finally(() => setChecking(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setSession(null)
    window.addEventListener(LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout)
  }, [])

  async function login(username, password) {
    const credentials = btoa(`${username}:${password}`)
    const nextSession = await requestSession(credentials)
    sessionStorage.setItem(STORAGE_KEY, credentials)
    setSession(nextSession)
  }

  function logout() {
    sessionStorage.removeItem(STORAGE_KEY)
    setSession(null)
  }

  function can(permissionCode) {
    if (!session) return false
    if (session.permissions === null) return session.user.role === 'OWNER'
    return session.permissions.includes(permissionCode)
  }

  return <AuthContext.Provider value={{ user, permissions: session?.permissions ?? null, can, checking, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
