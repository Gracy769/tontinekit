import { useCallback, useEffect, useState } from 'react'
import { Check, Clock3, Flag, Send, Users, WalletCards } from 'lucide-react'
import { api, type ContributionDispute, type MemberCircle } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'
import { connectSignetWallet } from '../lib/signetWallet'

const money = (n: number) => `${new Intl.NumberFormat('fr-SN').format(n)} XOF`
const date = (value: string) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
export function MemberCirclesPage() {
  const { t } = useI18n()
  const [circles, setCircles] = useState<MemberCircle[]>([])
  const [disputes, setDisputes] = useState<ContributionDispute[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const refresh = useCallback(async () => { setLoading(true); try { const result = await api.memberCircles(); setCircles(result.circles); const issues = await api.memberDisputes(); setDisputes(issues.disputes) } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your circles.') } finally { setLoading(false) } }, [])
  useEffect(() => { void refresh() }, [refresh])
  const confirm = async (id: string) => { setBusy(id); setError(''); try { await api.confirmContribution(id); await refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Could not confirm the entry.') } finally { setBusy('') } }
  const linkWallet = async (circle: MemberCircle) => { setBusy(`wallet:${circle.id}`); setError(''); setNotice(''); try { const wallet = await connectSignetWallet(); await api.setMemberSignetAddress(circle.id, wallet.address); setNotice(`Signet wallet linked to ${circle.name}. The organizer can now select it for a round payout.`); await refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Could not link your Signet wallet.') } finally { setBusy('') } }
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">MEMBER WORKSPACE</div><h1>{t('membership.title')}</h1><p>{t('membership.subtitle')}</p></div></div>
    {error && <div className="page-alert" role="alert">{error}</div>}{notice && <div className="page-notice" role="status">{notice}</div>}{loading ? <div className="section-card loading-state">{t('loading')}</div> : circles.length ? <div className="membership-list">{circles.map((circle) => <section className="section-card membership-card" key={circle.id}><div className="membership-heading"><div className="circle-mark"><Users size={17}/></div><div><h2>{circle.name}</h2><p>You are listed as {circle.memberName} · {money(circle.contributionXof)} / {circle.frequency === 'weekly' ? 'week' : 'month'}</p></div></div>
      <div className="member-signet-address"><span><b>Your Signet payout address</b><small>{circle.signetAddress ? <><code>{circle.signetAddress}</code><em>Wallet-connected{circle.signetAddressConfirmedAt ? ` · ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(circle.signetAddressConfirmedAt))}` : ''}</em></> : 'Not linked. Link your own wallet so the organizer can select it for a Signet test payout.'}</small></span><button className="outline-button" onClick={() => void linkWallet(circle)} disabled={busy === `wallet:${circle.id}`}><WalletCards size={14}/>{busy === `wallet:${circle.id}` ? 'Connecting…' : circle.signetAddress ? 'Change address' : 'Link Signet wallet'}</button></div>
      {circle.cycles.slice(0, 6).map((cycle) => { const me = cycle.members.find((m) => m.id === circle.memberId); return <div className="member-cycle" key={cycle.id}><div className="member-cycle-heading"><span><Clock3 size={14}/> Due {date(cycle.dueAt)}</span><b>Target pool {money(cycle.targetXof)}</b></div><div className="cycle-member-list">{cycle.members.map((member) => <div key={member.id} className="cycle-member-line"><span>{member.name}</span><span className={`cycle-status ${member.status}`}>{statusText(member.status, t)}</span>{member.id === circle.memberId && member.contribution?.id && !member.contribution.confirmedAt && <button className="tiny-action" onClick={() => void confirm(member.contribution!.id)} disabled={busy === member.contribution.id}>{busy === member.contribution.id ? '…' : <><Check size={13}/>{t('cycles.confirm')}</>}</button>}</div>)}</div>{me?.contribution && <p className="member-own-entry">Your entry: {money(me.contribution.amountXof)} · {me.contribution.confirmedAt ? `${t('receipt.confirmed')} ${date(me.contribution.confirmedAt)}` : t('cycles.recorded')}</p>}{me?.contribution?.id && <MemberDisputeControls contributionId={me.contribution.id} disputes={disputes.filter((d) => d.contributionId === me.contribution!.id)} refresh={refresh}/>}</div> })}
    </section>)}</div> : <section className="section-card empty-memberships"><Users size={24}/><h2>No circle invitations yet</h2><p>When an organizer shares an invitation link with you, open it while signed in to see the schedule and confirm your own contribution records here.</p></section>}
  </div>
}
function statusText(status: string, t: (key: string) => string) { return ({ paid: t('cycles.paid'), 'awaiting-confirmation': t('cycles.recorded'), pending: t('cycles.pending'), late: t('cycles.late') } as Record<string, string>)[status] ?? status }

function MemberDisputeControls({ contributionId, disputes, refresh }: { contributionId: string; disputes: ContributionDispute[]; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [explanation, setExplanation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const hasOpen = disputes.some((dispute) => dispute.status === 'open')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try { await api.openDispute(contributionId, explanation); setExplanation(''); setOpen(false); setNotice('Issue sent to the circle organizer. Your original entry was not changed.'); await refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not send the issue.') }
    finally { setBusy(false) }
  }
  return <div className="member-dispute-controls">
    {disputes.map((dispute) => <article className="member-dispute" key={dispute.id}><b>{dispute.status === 'open' ? 'Issue under review' : `Organizer ${dispute.status}`}</b><span>{dispute.explanation}</span>{dispute.organizerResponse && <small>Organizer response: {dispute.organizerResponse}</small>}</article>)}
    {notice && <p className="dispute-notice" role="status">{notice}</p>}
    {!hasOpen && !open && <button className="tiny-action" onClick={() => setOpen(true)}><Flag size={13}/>Report an issue with this entry</button>}
    {open && <form className="member-dispute-form" onSubmit={(event) => void submit(event)}><label>What looks incorrect?<textarea minLength={5} maxLength={500} value={explanation} onChange={(event) => setExplanation(event.target.value)} required placeholder="Describe the issue with the amount, date, or member." /></label>{error && <span className="form-message error" role="alert">{error}</span>}<div><button className="outline-button" type="button" onClick={() => setOpen(false)}>Cancel</button><button className="primary-button compact" disabled={busy || explanation.trim().length < 5}>{busy ? 'Sending…' : 'Send to organizer'} <Send size={13}/></button></div><small>Reporting an issue does not edit or remove the organizer’s entry.</small></form>}
  </div>
}
