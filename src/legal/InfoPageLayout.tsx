import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand } from '../components/Brand'
import { useAuth } from '../auth/AuthContext'
import './InfoPages.css'

export function InfoPageLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const { user } = useAuth()
  return <main className="info-shell">
    <header className="info-header">
      <Link to="/" aria-label="TontineKit home"><Brand /></Link>
      <nav aria-label="Information pages"><Link to="/security">Security</Link><Link to="/impact">Impact</Link><Link to="/privacy">Privacy</Link><Link to="/signet">Bitcoin Signet</Link><Link to="/terms">Terms</Link></nav>
      <Link className="info-signin" to={user ? '/app' : '/signin'}>{user ? 'Open workspace' : 'Sign in'} <ArrowRight size={14} /></Link>
    </header>
    <article className="info-article">
      <Link className="info-back" to="/"><ArrowLeft size={15} /> Back to home</Link>
      <h1>{title}</h1>
      <p className="info-intro">{intro}</p>
      <div className="info-content">{children}</div>
      <footer className="info-footer"><span>© 2026 TontineKit</span><div><Link to="/security">Security</Link><Link to="/impact">Impact</Link><Link to="/privacy">Privacy</Link><Link to="/signet">Bitcoin Signet</Link><Link to="/terms">Terms</Link></div></footer>
    </article>
  </main>
}
