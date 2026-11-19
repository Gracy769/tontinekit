import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AuthPage } from './auth/AuthPage'
import { Dashboard } from './dashboard/Dashboard'
import { HomePage } from './landing/HomePage'
import { PrivacyPage } from './legal/PrivacyPage'
import { TermsPage } from './legal/TermsPage'
import { SignetPage } from './legal/SignetPage'
import { HelpPage } from './legal/HelpPage'
import { I18nProvider } from './i18n/I18nContext'
import { InvitePage } from './dashboard/InvitePage'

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
    <Route path="/join/:token" element={<InvitePage />} />
    <Route path="/app/receipt/:id" element={<Gate><Dashboard /></Gate>} />
    <Route path="/app/*" element={<Gate><Dashboard /></Gate>} />
    <Route path="/privacy" element={<PrivacyPage />} />
    <Route path="/signet" element={<SignetPage />} />
    <Route path="/terms" element={<TermsPage />} />
    <Route path="/help" element={<HelpPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}

export default function App() {
  return <I18nProvider><AuthProvider><AppRoutes /></AuthProvider></I18nProvider>
}
