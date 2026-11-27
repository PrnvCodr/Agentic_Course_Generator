import { useAuth0 } from '@auth0/auth0-react'

// Whether Auth0 is actually configured with real credentials
export const isAuth0Configured = !!(
  import.meta.env.VITE_AUTH0_DOMAIN &&
  !import.meta.env.VITE_AUTH0_DOMAIN.includes('placeholder') &&
  !import.meta.env.VITE_AUTH0_DOMAIN.includes('YOUR_AUTH0')
)

// Identity used in demo mode when Auth0 is not configured.
const GUEST_USER = {
  name: 'Guest',
  email: 'demo@text-to-learn.local',
  picture:
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="#7209b7"/><text x="32" y="43" font-size="30" text-anchor="middle" fill="white" font-family="Arial">G</text></svg>'
    ),
}

/**
 * useAuth — safe wrapper around useAuth0.
 *
 * When Auth0 is configured it passes through the real auth state. When it is
 * NOT configured (local/demo), it returns an auto-signed-in "guest" so the
 * whole app is usable without any credentials.
 */
export function useAuth() {
  const auth = useAuth0()

  // Demo mode: no Auth0 credentials -> act as a signed-in guest.
  if (!isAuth0Configured) {
    return {
      ...auth,
      isAuthenticated: true,
      isLoading: false,
      user: GUEST_USER,
      isConfigured: false,
      safeLogin: () => {},
      safeLogout: () => {},
      getIdTokenClaims: async () => null,
    }
  }

  const safeLogin = () => auth.loginWithRedirect()
  const safeLogout = () => auth.logout({ logoutParams: { returnTo: window.location.origin } })

  return {
    ...auth,
    isConfigured: true,
    safeLogin,
    safeLogout,
  }
}
