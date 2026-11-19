import { ArrowDown, ArrowRight, CalendarDays, Check, CircleDollarSign, LockKeyhole, ShieldCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import './HomePage.css'

const steps = [
  { number: '01', title: 'Set the rhythm', copy: 'Choose a weekly or monthly contribution schedule for your circle.', icon: CalendarDays },
  { number: '02', title: 'Keep member records', copy: 'Add the people in your circle and keep their details together.', icon: UsersRound },
  { number: '03', title: 'Record contributions', copy: 'Log each contribution in XOF with a date and an optional note.', icon: CircleDollarSign },
]

export function HomePage() {
  const { user } = useAuth()
  const workspacePath = user ? '/app' : '/signin'

  return <main className="home-page">
    <header className="home-header">
      <Link to="/" aria-label="TontineKit home"><Brand /></Link>
      <nav className="home-nav" aria-label="Main navigation">
        <a href="#how-it-works">How it works</a>
        <a href="#privacy">Privacy</a>
        <a href="#signet">Bitcoin Signet</a>
      </nav>
      <div className="home-actions">
        <Link className="home-signin" to={workspacePath}>{user ? 'Open workspace' : 'Sign in'}</Link>
        {!user && <Link className="home-create" to="/signup">Create account <ArrowRight size={15} /></Link>}
      </div>
    </header>

    <section className="home-hero">
      <div className="hero-copy">
        <h1>Make every contribution easier to follow.</h1>
        <p className="hero-summary">TontineKit gives your savings circle one clear place for schedules, member records, and contribution entries.</p>
        <div className="hero-actions">
          <Link className="hero-primary" to={workspacePath}>{user ? 'Open your workspace' : 'Sign in'} <ArrowRight size={17} /></Link>
          {!user && <Link className="hero-secondary" to="/signup">Create an account</Link>}
        </div>
        <p className="hero-assurance"><ShieldCheck size={16} /> Your records stay in your account.</p>
      </div>

      <div className="home-preview-wrap" aria-label="Preview of the TontineKit workspace">
        <div className="home-preview">
          <div className="preview-topline"><span className="preview-brand"><Brand markOnly /> <b>Workspace</b></span><span className="preview-status"><i /> PRIVATE</span></div>
          <div className="preview-heading"><div><span className="preview-label">YOUR SAVINGS CIRCLE</span><h2>Clear records, in one place.</h2></div><div className="preview-icon"><UsersRound size={21} /></div></div>
          <div className="preview-overview">
            <div><span>Contribution schedule</span><b>Weekly or monthly</b><small>Choose the rhythm that fits your circle</small></div>
            <CalendarDays size={19} />
          </div>
          <div className="preview-list-head"><b>Keep each part together</b><span>RECORDS</span></div>
          <div className="preview-row"><span className="preview-row-icon members"><UsersRound size={16} /></span><span><b>Member records</b><small>Names and circle membership</small></span><Check size={16} /></div>
          <div className="preview-row"><span className="preview-row-icon contributions"><CircleDollarSign size={16} /></span><span><b>Contribution entries</b><small>Amount, date, and note in XOF</small></span><Check size={16} /></div>
          <div className="preview-foot"><LockKeyhole size={13} /> Organizer-managed · account-scoped</div>
        </div>
        <span className="preview-caption">A look inside your workspace</span>
      </div>
      <a className="hero-scroll" href="#how-it-works" aria-label="Scroll to how it works"><ArrowDown size={16} /></a>
    </section>

    <section className="home-process" id="how-it-works">
      <div className="process-heading"><h2>From a shared plan to a clear record.</h2><p>Keep the routine simple and the details easy to find.</p></div>
      <div className="process-steps">
        {steps.map(({ number, title, copy, icon: Icon }) => <article className="process-step" key={number}>
          <div className="step-top"><span>{number}</span><Icon size={19} strokeWidth={1.8} /></div>
          <h3>{title}</h3><p>{copy}</p>
        </article>)}
      </div>
    </section>

    <section className="home-trust" id="privacy">
      <div className="trust-copy"><span className="trust-icon"><LockKeyhole size={18} /></span><h2>Your records are yours to manage.</h2><p>Each organizer works in a private account. In this version, members are recorded by the organizer; they do not sign in to view shared circle records.</p><Link to="/privacy">Read the privacy overview <ArrowRight size={15} /></Link></div>
      <div className="trust-note"><span>RECORDS, NOT PAYMENT CONFIRMATIONS</span><p>Adding a contribution creates an organizer-entered record. It does not prove that cash or mobile money changed hands.</p></div>
    </section>

    <section className="home-signet" id="signet">
      <div className="signet-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><path d="M19 32h26M32 19v26"/><circle cx="32" cy="32" r="10"/></svg></div>
      <div><h2>Bitcoin Signet, for wallet ownership proof.</h2><p>Optionally sign a short message with Leather Wallet to link a Signet address. TontineKit does not send Bitcoin or charge a network fee for this signature.</p></div>
      <span className="signet-badge"><i /> SIGNET</span>
    </section>

    <section className="home-final-cta">
      <h2>Bring your circle’s records into focus.</h2>
      <Link to={workspacePath}>{user ? 'Open workspace' : 'Sign in to TontineKit'} <ArrowRight size={17} /></Link>
    </section>

    <footer className="home-footer">
      <div className="footer-main"><Link to="/" aria-label="TontineKit home"><Brand /></Link><div className="footer-links"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link>{!user && <Link to="/signin">Sign in</Link>}</div></div>
      <p className="testnet-note">Contribution records are kept in XOF and are not Bitcoin transfers. Wallet signatures use Bitcoin Signet; Signet funds have no real-world value. Message signing needs no network fee.</p>
      <span className="copyright">© 2026 TontineKit</span>
    </footer>
  </main>
}
