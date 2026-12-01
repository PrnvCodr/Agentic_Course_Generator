import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loginWithRedirect } = useAuth()
  const { pathname, search } = useLocation()
  const [error, setError] = useState('')
  if (isAuthenticated) return children
  const signIn = async () => {
    setError('')
    try { await loginWithRedirect({ appState: { returnTo: pathname + search } }) }
    catch { setError('Sign-in is temporarily unavailable. Please try again.') }
  }

  return <main className="auth-entry">
    <div className="pane empty-panel"><span className="panel-icon"><LockKeyhole size={22} aria-hidden="true" /></span>
      <h1>Open your learning workspace</h1><p>Sign in to continue to this page and access your private courses.</p>
      <div className="heading-actions"><button type="button" className="btn btn-primary" onClick={signIn}>Sign in</button><a className="btn btn-secondary" href="/demo">Explore demo</a></div>
      {error && <p role="alert">{error}</p>}
    </div>
  </main>
}
