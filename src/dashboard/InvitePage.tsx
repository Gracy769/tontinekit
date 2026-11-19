import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Check, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import { api } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'

type Invitation = { memberName: string; circleName: string; contributionXof: number; frequency: 'weekly' | 'monthly'; expiresAt: string }
export function InvitePage() {
  const { token = '' } = useParams()
  const { user } = useAuth()
  const { t } = useI18n()
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api.invitation(token).then((r) => setInvitation(r.invitation)).catch((e: unknown) => setError(e instanceof Error ? e.message : t('invite.expired'))) }, [token, t])
  const accept = async () => {
    setBusy(true); setError('')
    try { await api.acceptInvite(token); setJoined(true) }
    catch (e) { setError(e instanceof Error ? e.message : t('invite.expired')) }
    finally { setBusy(false) }
  }
  const destination = `/join/${encodeURIComponent(token)}`
  return <main className="invite-shell"><header><Brand/><Link to="/">TontineKit</Link></header><section className="invite-card"><div className="invite-mark">{joined ? <Check size={24}/> : <Users size={24}/>}</div>
    {error ? <><h1>{t('invite.title')}</h1><p className="invite-error">{error}</p><Link className="primary-button" to="/">Back to home <ArrowRight size={15}/></Link></> : !invitation ? <div className="loading-state">{t('loading')}</div> : <>
      <div className="eyebrow">TONTINEKIT · INVITATION</div><h1>{joined ? 'You joined the circle' : invitation.circleName}</h1>
      <p>{joined ? `Your account is now linked to ${invitation.memberName} in ${invitation.circleName}.` : `${invitation.memberName} invited you to join this savings circle.`}</p>
      <div className="invite-summary"><span>Contribution plan</span><b>{new Intl.NumberFormat('fr-SN').format(invitation.contributionXof)} XOF / {invitation.frequency === 'weekly' ? 'week' : 'month'}</b></div>
      {!user && <><p>{t('invite.signin')}</p><Link className="primary-button" to={`/signin?next=${encodeURIComponent(destination)}`}>Sign in to accept <ArrowRight size={15}/></Link><Link className="invite-signup" to={`/signup?next=${encodeURIComponent(destination)}`}>Create account</Link></>}
      {user && !joined && <><p className="invite-account">Accepting as <b>{user.email}</b>.</p><button className="primary-button" onClick={() => void accept()} disabled={busy}>{busy ? 'Joining…' : t('invite.accept')} <ArrowRight size={15}/></button></>}
      {joined && <Link className="primary-button" to="/app/memberships">Open my circles <ArrowRight size={15}/></Link>}
      {error && <p className="form-message error" role="alert">{error}</p>}
    </>}
  </section></main>
}
