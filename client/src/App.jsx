import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { useAuth } from './hooks/useAuth'
import ProtectedRoute from './components/ProtectedRoute'
import { setTokenGetter } from './utils/api'
import { hydrate, setProgressScope } from './utils/progressStore'

const Sidebar = lazy(() => import('./components/Sidebar'))
const CommandPalette = lazy(() => import('./components/CommandPalette'))
const LandingPage = lazy(() => import('./pages/LandingPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CoursePage = lazy(() => import('./pages/CoursePage'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const PricingPage = lazy(() => import('./pages/PricingPage'))

function Busy({ label }) {
  return <div className="route-busy" role="status"><span className="spinner-inline" aria-hidden="true" />{label}</div>
}

export default function App() {
  const { isAuthenticated, isLoading, isDemo, user, getAccessTokenSilently } = useAuth()
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    setProgressScope(isDemo ? 'demo' : user?.sub)
    setTokenGetter(isAuthenticated && !isDemo ? getAccessTokenSilently : null)
  }, [isAuthenticated, isDemo, user?.sub, getAccessTokenSilently])

  useEffect(() => {
    if (isAuthenticated && !isDemo) hydrate()
  }, [isAuthenticated, isDemo, user?.sub])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])

  if (isLoading) return <Busy label="Checking your session…" />

  return <MotionConfig reducedMotion="user">
    <a className="skip-link" href="#page-content">Skip to content</a>
    <div className={`app-shell ${isAuthenticated ? 'workspace-shell' : 'public-shell'}`}>
      {isAuthenticated && <Suspense fallback={null}><Sidebar /><CommandPalette /></Suspense>}
      <div id="page-content" className="main-content" tabIndex={-1}>
        <Suspense fallback={<Busy label="Loading page…" />}>
          <div key={pathname} className="route-body">
            <Routes>
              <Route path="/" element={isAuthenticated ? <HomePage /> : <LandingPage />} />
              <Route path="/demo" element={<HomePage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/pricing/return" element={<PricingPage />} />
              <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/course/:id" element={<ProtectedRoute><CoursePage /></ProtectedRoute>} />
              <Route path="/course/:courseId/module/:moduleIndex/lesson/:lessonIndex" element={<ProtectedRoute><LessonPage /></ProtectedRoute>} />
            </Routes>
          </div>
        </Suspense>
      </div>
    </div>
  </MotionConfig>
}
