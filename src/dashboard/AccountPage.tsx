import { useEffect, useState, type FormEvent } from 'react'
import { BadgeCheck, BellRing, Check, Clipboard, Download, Globe2, KeyRound, LogOut, Mail, ShieldCheck, Trash2, UserRound, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sendEmailVerification } from 'firebase/auth'
import { useAuth } from '../auth/AuthContext'
import { useI18n } from '../i18n/I18nContext'
import { api } from '../lib/api'
import { clearOfflineDrafts, draftCount } from '../lib/offline'
import './AccountPage.css'

export function AccountPage() {
  const { user, updateDisplayName, resetPassword, signOutUser } = useAuth()
  const { locale, setLocale } = useI18n()
  const [name, setName] = useState(user?.displayName ?? '')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [drafts, setDrafts] = useState(() => user ? draftCount(user.uid) : 0)
  const [copied, setCopied] = useState(false)
  const providers = user?.providerData.map((provider) => provider.providerId === 'google.com' ? 'Google' : provider.providerId === 'password' ? 'Email and password' : provider.providerId) ?? []
  useEffect(() => {
    if (!user) return
    const update = () => setDrafts(draftCount(user.uid))
    window.addEventListener('tontinekit-offline-change', update)
    return () => window.removeEventListener('tontinekit-offline-change', update)
  }, [user])

  const announce = (text: string, error = false) => { setMessage(text); setIsError(error) }
  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy('name'); announce('')
    try { await updateDisplayName(name); announce('Your display name has been updated.') }
    catch (error) { announce(error instanceof Error ? error.message : 'Could not update your name.', true) }
    finally { setBusy('') }
  }
  const sendReset = async () => {
    if (!user?.email) return announce('This account does not have an email address.', true)
    setBusy('reset'); announce('')
    try { await resetPassword(user.email); announce(`Password reset instructions sent to ${user.email}.`) }
    catch (error) { announce(error instanceof Error ? error.message : 'Could not send the reset email.', true) }
    finally { setBusy('') }
  }
  const sendVerification = async () => {
    if (!user) return
    setBusy('verify'); announce('')
    try { await sendEmailVerification(user); announce(`Verification link sent to ${user.email}.`) }
    catch (error) { announce(error instanceof Error ? error.message : 'Could not send a verification email.', true) }
    finally { setBusy('') }
  }
  const copyUid = async () => {
    if (!user) return
    try { await navigator.clipboard.writeText(user.uid); setCopied(true); setTimeout(() => setCopied(false), 1800) }
    catch { announce('Clipboard access is unavailable in this browser.', true) }
  }
  const exportData = async () => {
    setBusy('export'); announce('')
    try {
      const [groups, ledger] = await Promise.all([api.groups(), api.contributionsReport()])
      const payload = { exportedAt: new Date().toISOString(), account: { displayName: user?.displayName, email: user?.email, uid: user?.uid, createdAt: user?.metadata.creationTime }, circles: groups.groups, contributions: ledger.contributions, contributionsComplete: !ledger.hasMore, note: 'TontineKit export. Organizer-entered records and member confirmations are distinct; this export does not prove cash, bank, mobile money, or Bitcoin settlement.' }
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a'); link.href = url; link.download = `tontinekit-account-export-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url)
      announce(ledger.hasMore ? 'Export downloaded. It includes the latest 1,000 contribution records; contact support if you need older entries.' : 'Your account data export has been downloaded.')
    } catch (error) { announce(error instanceof Error ? error.message : 'Could not export account data.', true) }
    finally { setBusy('') }
  }
  const clearDrafts = () => {
    if (!user || !window.confirm(`Delete ${drafts} unsynced contribution draft${drafts === 1 ? '' : 's'} saved on this device? This cannot be undone.`)) return
    clearOfflineDrafts(user.uid); setDrafts(0); announce('Unsynced drafts were removed from this device.')
  }

  return <div className="content-wrap dashboard-page account-page">
    <div className="page-title-row"><div><div className="eyebrow">ACCOUNT CENTER</div><h1>Profile & settings</h1><p>Manage your identity, sign-in security, preferences, and personal data.</p></div></div>
    {message && <div className={`form-message ${isError ? 'error' : 'success'}`} role={isError ? 'alert' : 'status'}>{message}</div>}
    <section className="account-hero section-card"><div className="account-avatar">{(user?.displayName || user?.email || 'M').slice(0, 1).toUpperCase()}</div><div className="account-hero-copy"><span className="eyebrow">SIGNED IN ACCOUNT</span><h2>{user?.displayName || 'TontineKit member'}</h2><p>{user?.email || 'No email address'}</p></div><span className={`account-status ${user?.emailVerified ? 'verified' : ''}`}><i />{user?.emailVerified ? 'Email verified' : 'Email not verified'}</span></section>

    <div className="account-settings-grid">
      <section className="section-card account-panel account-profile-panel"><header><span className="account-panel-icon blue"><UserRound size={17}/></span><div><h2>Personal profile</h2><p>How your name appears in circles and records.</p></div></header>
        <form className="modal-form" onSubmit={(event) => void saveName(event)}><label>Display name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" minLength={2} maxLength={80} required /></label><label>Email address<input value={user?.email ?? ''} readOnly /></label><button className="primary-button" disabled={busy === 'name'}>{busy === 'name' ? 'Saving…' : 'Save profile'} <Check size={15}/></button></form>
        <div className="account-readonly-row"><span>Account created</span><b>{user?.metadata.creationTime ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(user.metadata.creationTime)) : 'Not available'}</b></div>
      </section>

      <section className="section-card account-panel" id="security"><header><span className="account-panel-icon sage"><ShieldCheck size={17}/></span><div><h2>Sign-in & security</h2><p>Review how this account signs in.</p></div></header>
        <div className="account-security-row"><span><KeyRound size={15}/> Sign-in method</span><b>{providers.length ? providers.join(', ') : 'Provider unavailable'}</b></div>
        <div className="account-security-row"><span><Mail size={15}/> Email status</span><b>{user?.emailVerified ? 'Verified' : 'Not verified'}</b></div>
        {!user?.emailVerified && user?.email && <button className="account-action-link" onClick={() => void sendVerification()} disabled={busy === 'verify'}><BadgeCheck size={15}/>{busy === 'verify' ? 'Sending…' : 'Send verification email'}</button>}
        {providers.includes('Email and password') && <button className="account-action-link" onClick={() => void sendReset()} disabled={busy === 'reset'}><Mail size={15}/>{busy === 'reset' ? 'Sending…' : 'Send password reset link'}</button>}
        <button className="account-action-link danger" onClick={() => void signOutUser()}><LogOut size={15}/>Sign out of this device</button>
      </section>

      <section className="section-card account-panel"><header><span className="account-panel-icon gold"><Globe2 size={17}/></span><div><h2>App preferences</h2><p>Choose the language used in navigation and supported screens.</p></div></header>
        <label className="account-select-label">Display language<select value={locale} onChange={(event) => setLocale(event.target.value as 'en' | 'fr')}><option value="en">English</option><option value="fr">Français</option></select></label>
        <div className="account-security-row"><span><WalletCards size={15}/> Circle record currency</span><b>XOF · West African CFA franc</b></div>
        <div className="account-security-row"><span><BellRing size={15}/> Reminders</span><b>Calendar and copy tools</b></div>
        <p className="account-helper">TontineKit does not send messages or background notifications. Use the cycle page to copy a reminder or download calendar events.</p>
      </section>

      <section className="section-card account-panel"><header><span className="account-panel-icon lilac"><Download size={17}/></span><div><h2>Your data & privacy</h2><p>Download a copy of your account records and manage this device’s queue.</p></div></header>
        <div className="account-security-row"><span>Private account ID</span><button className="account-copy-button" onClick={() => void copyUid()}>{copied ? <Check size={14}/> : <Clipboard size={14}/>} {copied ? 'Copied' : 'Copy ID'}</button></div>
        <button className="account-action-link" onClick={() => void exportData()} disabled={busy === 'export'}><Download size={15}/>{busy === 'export' ? 'Preparing export…' : 'Download account data (JSON)'}</button>
        <div className="account-security-row"><span>Unsynced drafts on this device</span><b>{drafts}</b></div>
        {drafts > 0 && <button className="account-action-link danger" onClick={clearDrafts}><Trash2 size={15}/>Clear unsynced drafts</button>}
        <div className="account-legal-links"><Link to="/privacy">Privacy details</Link><Link to="/terms">Terms</Link><Link to="/signet">Signet test network</Link></div>
      </section>
    </div>
  </div>
}
