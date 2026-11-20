import type { ReactNode } from 'react'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { I18nProvider } from './i18n/I18nContext'

const AuthPage = lazy(() => import('./auth/AuthPage').then((module) => ({ default: module.AuthPage })))
const Dashboard = lazy(() => import('./dashboard/Dashboard').then((module) => ({ default: module.Dashboard })))
const HomePage = lazy(() => import('./landing/HomePage').then((module) => ({ default: module.HomePage })))
const PrivacyPage = lazy(() => import('./legal/PrivacyPage').then((module) => ({ default: module.PrivacyPage })))
const TermsPage = lazy(() => import('./legal/TermsPage').then((module) => ({ default: module.TermsPage })))
const SignetPage = lazy(() => import('./legal/SignetPage').then((module) => ({ default: module.SignetPage })))
const HelpPage = lazy(() => import('./legal/HelpPage').then((module) => ({ default: module.HelpPage })))
const InvitePage = lazy(() => import('./dashboard/InvitePage').then((module) => ({ default: module.InvitePage })))
const JudgePage = lazy(() => import('./landing/JudgePage').then((module) => ({ default: module.JudgePage })))
const SecurityPage = lazy(() => import('./legal/SecurityPage').then((module) => ({ default: module.SecurityPage })))
const ImpactPage = lazy(() => import('./legal/ImpactPage').then((module) => ({ default: module.ImpactPage })))

function Gate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading"><span className="loading-mark">t</span><span>Opening your workspace…</span></div>
  return user ? <>{children}</> : <Navigate to="/signin" replace />
}

function AppRoutes() {
  const { user } = useAuth()
  return <Suspense fallback={<div className="page-loading" role="status"><span className="loading-mark">t</span><span>Loading page…</span></div>}><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/signin" element={user ? <Navigate to="/app" replace /> : <AuthPage />} />
    <Route path="/signup" element={user ? <Navigate to="/app" replace /> : <AuthPage />} />
    <Route path="/join/:token" element={<InvitePage />} />
    <Route path="/judge" element={<JudgePage />} />
    <Route path="/app/receipt/:id" element={<Gate><Dashboard /></Gate>} />
    <Route path="/app/*" element={<Gate><Dashboard /></Gate>} />
    <Route path="/privacy" element={<PrivacyPage />} />
    <Route path="/security" element={<SecurityPage />} />
    <Route path="/impact" element={<ImpactPage />} />
    <Route path="/signet" element={<SignetPage />} />
    <Route path="/terms" element={<TermsPage />} />
    <Route path="/help" element={<HelpPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense>
}

export default function App() {
  return <I18nProvider><AuthProvider><AppRoutes /></AuthProvider></I18nProvider>
}
