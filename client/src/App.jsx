import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from './hooks/useAuth'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import LandingPage from './pages/LandingPage'
import HomePage from './pages/HomePage'
import CoursesPage from './pages/CoursesPage'
import CoursePage from './pages/CoursePage'
import DashboardPage from './pages/DashboardPage'
import CommandPalette from './components/CommandPalette'
import LoadingSpinner from './components/LoadingSpinner'
import { setTokenGetter } from './utils/api'
import { hydrate as hydrateProgress, setProgressScope } from './utils/progressStore'


const LessonPage = lazy(() => import('./pages/LessonPage'))

function App() {
  const { isAuthenticated, isLoading, isDemo, user, getAccessTokenSilently } = useAuth()
  const location = useLocation()

  useLayoutEffect(() => {
    setProgressScope(isDemo ? 'demo' : user?.sub)
    setTokenGetter(isAuthenticated && !isDemo ? getAccessTokenSilently : null)
  }, [isAuthenticated, isDemo, user?.sub, getAccessTokenSilently])

  // Pull saved progress from the backend into the local store on load
  useEffect(() => {
    if (isAuthenticated && !isDemo) hydrateProgress()
  }, [isAuthenticated, isDemo, user?.sub])

  // Show loading spinner while Auth0 checks the session
  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner message="Checking your session..." />
      </div>
    )
  }

  return (
    <div className="app-shell">
      {/* Sidebar is only shown to authenticated users */}
      {isAuthenticated && <Sidebar />}
      {isAuthenticated && <CommandPalette />}

      <div className={`main-content ${!isAuthenticated ? 'no-sidebar' : ''}`}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
          {/*
           * "/" — Landing page for guests, Course Generator for logged-in users.
           * This is the gateway: if not logged in you see the marketing page.
           */}
          <Route
            path="/"
            element={isAuthenticated ? <HomePage /> : <LandingPage />}
          />

          <Route path="/demo" element={<HomePage />} />

          {/* My Courses — protected */}
          <Route
            path="/courses"
            element={
              <ProtectedRoute>
                <CoursesPage />
              </ProtectedRoute>
            }
          />

          {/* Dashboard — protected */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Course viewer — protected */}
          <Route
            path="/course/:id"
            element={
              <ProtectedRoute>
                <CoursePage />
              </ProtectedRoute>
            }
          />

          {/* Lesson viewer — protected */}
          <Route
            path="/course/:courseId/module/:moduleIndex/lesson/:lessonIndex"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingSpinner message="Loading lesson…" />}><LessonPage /></Suspense>
              </ProtectedRoute>
            }
          />
          </Routes>
        </AnimatePresence>
      </div>

      <style>{`
        .no-sidebar { margin-left: 0 !important; }
      `}</style>
    </div>
  )
}

export default App
