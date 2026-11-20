import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardCheck, Eye, FlaskConical, ShieldCheck, UserRoundPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import './JudgePage.css'

export function JudgePage() {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const email = import.meta.env.VITE_JUDGE_DEMO_EMAIL as string | undefined
  const password = import.meta.env.VITE_JUDGE_DEMO_PASSWORD as string | undefined
  const isDemo = Boolean(user && email && user.email === email)
  useEffect(() => { if (opening && isDemo) { sessionStorage.removeItem('tontinekit.judge-tour-dismissed'); navigate('/app?tour=judge') } }, [opening, isDemo, navigate])
  const open = async () => {
    if (isDemo) { sessionStorage.removeItem('tontinekit.judge-tour-dismissed'); return navigate('/app?tour=judge') }
    if (!email || !password) return setError('Judge mode is not configured in this deployment.')
    setBusy(true); setError('')
    try { await signIn(email, password); setOpening(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not open judge mode. Please try again.') }
    finally { setBusy(false) }
  }
  return <main className="judge-shell"><header><Link to="/"><Brand /></Link><span><FlaskConical size={14}/> FICTIONAL SAMPLE WORKSPACE</span></header><article className="judge-card"><div className="judge-icon"><ClipboardCheck size={22}/></div><span className="eyebrow">3-MINUTE GUIDED REVIEW</span><h1>See a savings circle from schedule to close-out.</h1><p>Open the seeded TontineKit organizer account with fictional circles, member names, contribution entries, corrections, and reconciliation records.</p><div className="judge-facts"><span><Eye size={15}/> Read-only demo account</span><span><ShieldCheck size={15}/> Separate from your personal account</span></div><button className="primary-button" onClick={() => void open()} disabled={busy}>{busy ? 'Opening sample workspace…' : isDemo ? 'Continue to judge mode' : 'Open judge mode'} <ArrowRight size={16}/></button>{error && <p className="form-message error" role="alert">{error}</p>}<small>The demo login is publicly available to reviewers and can view only its fictional sample data. It cannot create, change, or delete circle records.</small><div className="judge-interactive"><div><b>Want to try creating or changing records?</b><span>Create a separate organizer account and use fictional names and amounts there.</span></div><Link to="/signup"><UserRoundPlus size={15}/> Create interactive account</Link></div></article><footer><Link to="/security">Security model</Link><Link to="/impact">Impact hypothesis</Link><Link to="/signet">Signet test-network limits</Link></footer></main>
}
