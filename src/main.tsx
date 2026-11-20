import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './App.css'
import App from './App.tsx'

class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TontineKit render error', error, info.componentStack)
  }

  render() {
    if (this.state.error) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f7f8fa', color: '#17304d', fontFamily: 'system-ui, sans-serif' }}><section style={{ maxWidth: 520, padding: 32, border: '1px solid #dce3ec', borderRadius: 16, background: 'white' }}><p style={{ color: '#b45309', fontWeight: 700, letterSpacing: '.12em', fontSize: 12 }}>TONTINEKIT</p><h1 style={{ margin: '8px 0' }}>This page could not be opened</h1><p style={{ color: '#64748b', lineHeight: 1.6 }}>A page error interrupted the workspace. Reload to try again. Your saved circle records are not affected.</p><details style={{ margin: '16px 0', color: '#64748b', fontSize: 13 }}><summary style={{ cursor: 'pointer' }}>Error details</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{this.state.error.name}: {this.state.error.message}</pre></details><button onClick={() => window.location.reload()} style={{ border: 0, borderRadius: 8, padding: '12px 18px', background: '#2857cf', color: 'white', fontWeight: 700, cursor: 'pointer' }}>Reload page</button></section></main>
    return this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <BrowserRouter><App /></BrowserRouter>
    </AppErrorBoundary>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/service-worker.js') })
}
