import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, useNavigate } from 'react-router-dom'
import { Auth0Provider } from '@auth0/auth0-react'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import './styles/ui-utilities.css'
import './index.css'
import './styles/workspace.css'
import { isDemo } from './utils/demo'

const domain   = import.meta.env.VITE_AUTH0_DOMAIN   || 'placeholder.auth0.com'
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID || 'placeholder'

/**
 * Auth0ProviderWithNavigate — must be inside BrowserRouter so useNavigate works.
 * onRedirectCallback sends the user back to the page they originally tried to visit.
 */
// eslint-disable-next-line react-refresh/only-export-components -- entry-point provider wrapper
function Auth0ProviderWithNavigate({ children }) {
  const navigate = useNavigate()

  const onRedirectCallback = (appState) => {
    navigate(appState?.returnTo || '/', { replace: true })
  }

  if (isDemo) return children

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: import.meta.env.VITE_AUTH0_AUDIENCE || undefined,
        connection: import.meta.env.VITE_AUTH0_CONNECTION || undefined,
      }}
      onRedirectCallback={onRedirectCallback}
      cacheLocation="localstorage"
    >
      {children}
    </Auth0Provider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <Auth0ProviderWithNavigate>
            <ToastProvider>
              <App />
            </ToastProvider>
          </Auth0ProviderWithNavigate>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
