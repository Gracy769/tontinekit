import { useEffect, useState } from 'react'
import { History, ShieldCheck } from 'lucide-react'
import { api, type Circle } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'

const date = (s: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s))
export function AuditPage() {
  const { t } = useI18n(); const [groups, setGroups] = useState<Circle[]>([]); const [id, setId] = useState(''); const [events, setEvents] = useState<Array<{ id: string; type: string; details: Record<string, unknown>; createdAt: string; memberName: string | null }>>([]); const [error, setError] = useState('')
  useEffect(() => { api.groups().then((r) => { setGroups(r.groups); setId(r.groups[0]?.id ?? '') }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load circles.')) }, [])
  useEffect(() => { if (id) api.audit(id).then((r) => setEvents(r.events)).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load history.')) }, [id])
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">TRANSPARENT RECORDS</div><h1>{t('audit.title')}</h1><p>{t('audit.subtitle')}</p></div><ShieldCheck size={21} color="#73927f"/></div>
    <div className="cycle-toolbar"><label>Select circle<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose a circle</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label></div>{error && <div className="page-alert" role="alert">{error}</div>}
    <section className="section-card audit-list">{events.length ? events.map((event) => <article className="audit-event" key={event.id}><span className="audit-icon"><History size={15}/></span><div className="audit-event-copy"><b>{eventLabel(event.type)}</b><small>{event.memberName ? `${event.memberName} · ` : ''}{date(event.createdAt)}</small>{event.type === 'contribution.corrected' && <p>{formatCorrection(event.details)}</p>}</div></article>) : <div className="empty-activity">{groups.length ? 'Circle changes and contribution records will appear here.' : 'Create a circle to start an activity history.'}</div>}</section>
  </div>
}
function eventLabel(type: string) { return ({ 'circle.created': 'Circle created', 'member.added': 'Member added', 'member.invited': 'Invitation created', 'member.joined': 'Member joined', 'contribution.recorded': 'Contribution recorded', 'contribution.confirmed': 'Member confirmed a contribution', 'contribution.corrected': 'Contribution corrected' } as Record<string, string>)[type] ?? type }
function formatCorrection(details: Record<string, unknown>) {
  const before = details.before as { amountXof?: number; note?: string | null } | undefined; const after = details.after as { amountXof?: number; note?: string | null } | undefined
  return `${new Intl.NumberFormat('fr-SN').format(before?.amountXof ?? 0)} → ${new Intl.NumberFormat('fr-SN').format(after?.amountXof ?? 0)} XOF · ${String(details.reason ?? '')}`
}
