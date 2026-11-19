import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from './AuthContext'
import { Brand } from '../components/Brand'

export function AuthPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { signIn, signUp, signInWithGoogle, resetPassword, configured } = useAuth()
  const initialMode = params.get('mode') === 'signup' || location.pathname === '/signup' ? 'signup' : 'signin'
  const returnTo = params.get('next')?.startsWith('/join/') ? params.get('next')! : '/app'
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      if (mode === 'signup') await signUp(name, email, password)
      else await signIn(email, password)
      navigate(returnTo)
    } catch (err) {
      setError(errorText(err))
    } finally { setBusy(false) }
  }

  const google = async () => {
    setBusy(true); setError('')
    try { await signInWithGoogle(); navigate(returnTo) }
    catch (err) { setError(errorText(err)) }
    finally { setBusy(false) }
  }

  const forgot = async () => {
    if (!email) { setError('Enter your email address first.'); return }
    setBusy(true); setError('')
    try { await resetPassword(email); setNotice('Password reset instructions are on their way.') }
    catch (err) { setError(errorText(err)) }
    finally { setBusy(false) }
  }

  return (
    <main className="auth-shell">
      <div className="auth-topbar">
        <Brand />
        <Link className="quiet-link" to="/">Back to home <ArrowRight size={15} /></Link>
      </div>
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-brand-mark"><Brand markOnly /></div>
        <div className="eyebrow">YOUR CIRCLE, IN SYNC</div>
        <h1 id="auth-heading">{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-subtitle">{mode === 'signup' ? 'Set up your secure space for group savings.' : 'Sign in to keep your savings circle moving.'}</p>

        <button className="google-button" onClick={google} disabled={busy} type="button">
          <span className="google-g">G</span> Continue with Google
        </button>
        <div className="or-divider"><span>or continue with email</span></div>

        <form onSubmit={submit} className="auth-form">
          {mode === 'signup' && <label className="field-label">Your name
            <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Awa Diop" required minLength={2} />
          </label>}
          <label className="field-label">Email address
            <span className="input-wrap"><Mail size={17} /><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></span>
          </label>
          <label className="field-label">Password
            <span className="input-wrap"><LockKeyhole size={17} /><input type={visible ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'} minLength={mode === 'signup' ? 8 : 1} required /><button className="icon-button" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
          </label>
          {mode === 'signin' && <button type="button" className="forgot-link" onClick={forgot}>Forgot password?</button>}
          {error && <div className="form-message error" role="alert">{error}</div>}
          {notice && <div className="form-message success" role="status">{notice}</div>}
          {!configured && <div className="form-message config-message" role="status">Authentication setup is not connected yet. Add your Firebase project settings to enable sign in.</div>}
          <button className="primary-button" disabled={busy} type="submit">{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
        </form>

        <div className="auth-switch">{mode === 'signup' ? 'Already have an account?' : "Don't have an account?"} <button onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); setNotice('') }} type="button">{mode === 'signup' ? 'Sign in' : 'Sign up'}</button></div>
        <div className="secure-note"><ShieldCheck size={15} /> Encrypted sign-in, protected by Firebase</div>
      </section>
      <footer className="auth-footer"><Link to="/privacy">Privacy</Link><span>·</span><Link to="/terms">Terms</Link><span>·</span><span>© 2026 TontineKit</span></footer>
    </main>
  )
}

function errorText(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : ''
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'An account already exists for this email.',
    'auth/weak-password': 'Use a password with at least 8 characters.',
    'auth/popup-closed-by-user': 'The Google sign-in window was closed before finishing.',
    'auth/unauthorized-domain': 'This domain is not enabled for Firebase sign-in yet.',
  }
  return messages[code] ?? (error instanceof Error ? error.message : 'Something went wrong. Please try again.')
}
