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

async function requestCurrentUser(credentials) {
  const response = await window.fetch('/api/auth/me', {
    headers: { Authorization: `Basic ${credentials}` },
  })
  if (!response.ok) throw new Error('Invalid username or password.')
  return response.json()
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(() => Boolean(readStoredCredentials()))

  useEffect(() => {
    const credentials = readStoredCredentials()
    if (!credentials) return
    requestCurrentUser(credentials)
      .then(setUser)
      .catch(() => sessionStorage.removeItem(STORAGE_KEY))
      .finally(() => setChecking(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener(LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout)
  }, [])

  async function login(username, password) {
    const credentials = btoa(`${username}:${password}`)
    const currentUser = await requestCurrentUser(credentials)
    sessionStorage.setItem(STORAGE_KEY, credentials)
    setUser(currentUser)
  }

  function logout() {
    sessionStorage.removeItem(STORAGE_KEY)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, checking, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
