import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import LoginPage from './LoginPage.jsx'
import { AuthProvider, installAuthFetch, useAuth } from './auth.jsx'
import './styles/global.css'

// Must run before App mounts so its first fetches carry the Basic credentials.
installAuthFetch()

function AuthGate() {
  const { user, checking } = useAuth()
  if (checking) return null
  return user ? <App /> : <LoginPage />
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  </React.StrictMode>
)
