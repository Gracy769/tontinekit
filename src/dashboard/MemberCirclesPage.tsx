import { useCallback, useEffect, useState } from 'react'
import { Check, Clock3, Users } from 'lucide-react'
import { api, type MemberCircle } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'

const money = (n: number) => `${new Intl.NumberFormat('fr-SN').format(n)} XOF`
const date = (value: string) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
export function MemberCirclesPage() {
  const { t } = useI18n()
  const [circles, setCircles] = useState<MemberCircle[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const refresh = useCallback(() => api.memberCircles().then((r) => setCircles(r.circles)).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load your circles.')).finally(() => setLoading(false)), [])
  useEffect(() => { void refresh() }, [refresh])
  const confirm = async (id: string) => { setBusy(id); setError(''); try { await api.confirmContribution(id); await refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Could not confirm the entry.') } finally { setBusy('') } }
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">MEMBER WORKSPACE</div><h1>{t('membership.title')}</h1><p>{t('membership.subtitle')}</p></div></div>
    {error && <div className="page-alert" role="alert">{error}</div>}{loading ? <div className="section-card loading-state">{t('loading')}</div> : circles.length ? <div className="membership-list">{circles.map((circle) => <section className="section-card membership-card" key={circle.id}><div className="membership-heading"><div className="circle-mark"><Users size={17}/></div><div><h2>{circle.name}</h2><p>You are listed as {circle.memberName} · {money(circle.contributionXof)} / {circle.frequency === 'weekly' ? 'week' : 'month'}</p></div></div>
      {circle.cycles.slice(0, 6).map((cycle) => { const me = cycle.members.find((m) => m.id === circle.memberId); return <div className="member-cycle" key={cycle.id}><div className="member-cycle-heading"><span><Clock3 size={14}/> Due {date(cycle.dueAt)}</span><b>Target pool {money(cycle.targetXof)}</b></div><div className="cycle-member-list">{cycle.members.map((member) => <div key={member.id} className="cycle-member-line"><span>{member.name}</span><span className={`cycle-status ${member.status}`}>{statusText(member.status, t)}</span>{member.id === circle.memberId && member.contribution?.id && !member.contribution.confirmedAt && <button className="tiny-action" onClick={() => void confirm(member.contribution!.id)} disabled={busy === member.contribution.id}>{busy === member.contribution.id ? '…' : <><Check size={13}/>{t('cycles.confirm')}</>}</button>}</div>)}</div>{me?.contribution && <p className="member-own-entry">Your entry: {money(me.contribution.amountXof)} · {me.contribution.confirmedAt ? `${t('receipt.confirmed')} ${date(me.contribution.confirmedAt)}` : t('cycles.recorded')}</p>}</div> })}
    </section>)}</div> : <section className="section-card empty-memberships"><Users size={24}/><h2>No circle invitations yet</h2><p>When an organizer shares an invitation link with you, open it while signed in to see the schedule and confirm your own contribution records here.</p></section>}
  </div>
}
function statusText(status: string, t: (key: string) => string) { return ({ paid: t('cycles.paid'), 'awaiting-confirmation': t('cycles.recorded'), pending: t('cycles.pending'), late: t('cycles.late') } as Record<string, string>)[status] ?? status }
