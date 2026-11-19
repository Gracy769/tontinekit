import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AuthPage } from './auth/AuthPage'
import { Dashboard } from './dashboard/Dashboard'
import { LegalPage } from './legal/LegalPage'
import { HomePage } from './landing/HomePage'

function Gate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading"><span className="loading-mark">t</span><span>Opening your workspace…</span></div>
  return user ? <>{children}</> : <Navigate to="/signin" replace />
}

function AppRoutes() {
  const { user } = useAuth()
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/signin" element={user ? <Navigate to="/app" replace /> : <AuthPage />} />
    <Route path="/signup" element={user ? <Navigate to="/app" replace /> : <AuthPage />} />
    <Route path="/app/*" element={<Gate><Dashboard /></Gate>} />
    <Route path="/privacy" element={<LegalPage />} />
    <Route path="/terms" element={<LegalPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>
}
