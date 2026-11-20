import { ArrowRight, CalendarDays, Check, CircleDollarSign, Fingerprint, UsersRound, FlaskConical, History, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import './HomePage.css'
import './HomePageA11y.css'

const steps = [
  { number: '01', title: 'Set the rhythm', copy: 'Choose a weekly or monthly contribution schedule.', icon: CalendarDays },
  { number: '02', title: 'Add the circle', copy: 'Keep member names together in one private workspace.', icon: UsersRound },
  { number: '03', title: 'Record contributions', copy: 'Log each amount in XOF with a date and optional note.', icon: CircleDollarSign },
]

export function HomePage() {
  const { user } = useAuth()
  const workspacePath = user ? '/app' : '/signin'

  return <main className="home-page">
    <header className="home-header">
      <Link to="/" aria-label="TontineKit home"><Brand /></Link>
      <nav className="home-nav" aria-label="Main navigation">
        <a href="#how-it-works">How it works</a>
        <Link to="/security">Security</Link>
        <Link to="/impact">Impact</Link>
        <Link to="/signet">Bitcoin Signet</Link>
        <Link to="/terms">Terms</Link>
      </nav>
      <div className="home-actions">
        <Link className="home-signin" to={workspacePath}>{user ? 'Open workspace' : 'Sign in'}</Link>
        {!user && <><Link className="home-create" to="/signup">Create account <ArrowRight size={15} /></Link><Link className="home-create" to="/judge"><FlaskConical size={15}/> Judge mode</Link></>}
      </div>
    </header>

    <section className="home-hero">
      <h1>KEEP THE<br /><span>CIRCLE CLEAR.</span></h1>
      <div className="hero-copy">
        <p>For savings-circle organizers tracking schedules, partial contributions, corrections, and payout reconciliation—in one private workspace.</p>
        <div className="hero-actions">
          <Link className="hero-primary" to={workspacePath}>{user ? 'Open workspace' : 'Sign in'} <ArrowRight size={17} /></Link>
          {!user && <><Link className="hero-secondary" to="/signup">Create an account</Link><Link className="hero-secondary" to="/judge">Try judge mode <ArrowRight size={14}/></Link></>}
        </div>
        <div className="hero-detail"><span><Fingerprint size={17} /> Private to your account</span><span><Check size={17} /> Organizer-managed records</span></div>
      </div>
    </section>

    <section className="workspace-showcase" aria-labelledby="workspace-preview-title">
      <div className="showcase-heading"><div><span className="showcase-label">FICTIONAL SAMPLE · READ-ONLY</span><h2 id="workspace-preview-title">Follow one round from contribution to reconciliation.</h2></div><Link to={user ? '/app' : '/judge'}>{user ? 'Open workspace' : 'Explore the sample'} <ArrowRight size={15} /></Link></div>
      <div className="mock-dashboard" aria-labelledby="workspace-preview-title">
        <div className="mock-sidebar">
          <div className="mock-brand"><Brand markOnly /><span>Workspace</span></div>
          <div className="mock-nav-current"><span className="mock-nav-icon"><Fingerprint size={15} /></span>Overview</div>
          <div className="mock-nav-item"><span className="mock-nav-icon"><UsersRound size={15} /></span>My circles</div>
          <div className="mock-nav-item"><span className="mock-nav-icon"><CalendarDays size={15} /></span>Activity</div>
          <div className="mock-sidebar-bottom"><span className="mock-avatar">{user?.displayName?.slice(0, 1).toUpperCase() ?? 'T'}</span><span><b>{user?.displayName || 'Your account'}</b><small>Private workspace</small></span></div>
        </div>
        <div className="mock-main">
          <div className="mock-topline"><span>Workspace <i>/</i> Overview</span><span className="mock-private"><i />PRIVATE</span></div>
          <div className="mock-welcome"><div><span>ORGANIZER VIEW · FICTIONAL DATA</span><h3>{user?.displayName ? `Good day, ${user.displayName.split(/[\s@]/)[0]}.` : 'Make every round easier to explain.'}</h3><p>For circle organizers tracking contributions, shortfalls, and payout turns.</p></div><Link to={user ? '/app' : '/judge'}>Explore this sample <ArrowRight size={14} /></Link></div>
          <div className="mock-stats">
            <div className="mock-stat"><span>Total recorded</span><b>351,000 <small>XOF</small></b><i>Across 3 fictional circles</i></div>
            <div className="mock-stat"><span>Active circles</span><b>03</b><i>Example groups</i></div>
            <div className="mock-stat"><span>People in circles</span><b>13</b><i>Fictional member records</i></div>
          </div>
          <div className="mock-ledger"><div><b>Dakar Market Savings</b><span>Fictional · monthly · 5 members</span></div><div className="mock-ledger-row"><span className="mock-ledger-icon"><History size={16}/></span><span><b>Round reconciliation</b><small>Expected pool · recorded entries · remaining shortfall</small></span><strong>Review round <ArrowRight size={13}/></strong></div><div className="mock-boundary"><ShieldCheck size={13}/> Entries show what the organizer recorded; they do not confirm cash or mobile-money settlement.</div></div>
        </div>
      </div>
      <p className="showcase-caption">Fictional sample values. Open the read-only sample workspace to explore; create an account to try the workflow with your own records.</p>
    </section>

    <section className="home-process" id="how-it-works">
      <div className="process-heading"><h2>From a schedule to a record.</h2><p>Three simple steps keep the details easy to find.</p></div>
      <div className="process-steps">
        {steps.map(({ number, title, copy, icon: Icon }) => <article className="process-step" key={number}>
          <div className="step-top"><span>{number}</span><Icon size={20} strokeWidth={1.8} /></div>
          <h3>{title}</h3><p>{copy}</p>
        </article>)}
      </div>
    </section>

    <section className="home-guides" aria-labelledby="guides-title">
      <div className="guides-intro"><h2 id="guides-title">Know how your records work.</h2><p>Clear explanations for privacy, Signet wallet proof, and service terms.</p></div>
      <div className="guide-list">
        <Link to="/security"><span><b>Security model</b><small>What the app protects and what it cannot guarantee.</small></span><ArrowRight size={18} /></Link>
        <Link to="/impact"><span><b>Impact hypothesis</b><small>Who it is for and what a pilot should measure.</small></span><ArrowRight size={18} /></Link>
        <Link to="/signet"><span><b>Bitcoin Signet</b><small>How wallet-approved test payments work.</small></span><ArrowRight size={18} /></Link>
        <Link to="/terms"><span><b>Terms of use</b><small>The current service scope and its limits.</small></span><ArrowRight size={18} /></Link>
      </div>
    </section>

    <section className="home-final-cta">
      <div><h2>Keep your circle moving.</h2><p>Start with a clear schedule and a record you can follow.</p></div>
      <Link to={workspacePath}>{user ? 'Open workspace' : 'Sign in to TontineKit'} <ArrowRight size={17} /></Link>
    </section>

    <footer className="home-footer">
      <div className="footer-main"><Link to="/" aria-label="TontineKit home"><Brand /></Link><div className="footer-links"><Link to="/security">Security</Link><Link to="/impact">Impact</Link><Link to="/signet">Bitcoin Signet</Link><Link to="/terms">Terms</Link><Link to="/help">Help</Link>{!user && <Link to="/signin">Sign in</Link>}</div></div>
      <p className="testnet-note">XOF contributions are organizer-entered records, not Bitcoin transfers. Optional Bitcoin transfers use Signet only; Signet coins have no real-world value.</p>
      <span className="copyright">© 2026 TontineKit</span>
    </footer>
  </main>
}
