import { useEffect, useState } from 'react'
import { ArrowRight, Bitcoin, CircleAlert, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, type Circle, type CircleCycle } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { SignetPayoutPanel } from './CyclesPage'

type CirclePayouts = { circle: Circle; cycles: CircleCycle[] }
const money = (value: number) => `${new Intl.NumberFormat('fr-SN').format(value)} XOF`
const date = (value: string) => {
  const normalized = value.slice(0, 10)
  const parsed = new Date(`${normalized}T12:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed) : 'Date unavailable'
}

export function BitcoinPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<CirclePayouts[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const readOnly = user?.email === import.meta.env.VITE_JUDGE_DEMO_EMAIL

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true); setError('')
      try {
        const circles = (await api.groups()).groups
        const rows = await Promise.all(circles.map(async (circle) => ({ circle, cycles: (await api.cycles(circle.id)).cycles.filter((cycle) => Boolean(cycle.closedAt && cycle.payoutMemberId)) })))
        if (active) setItems(rows.filter((row) => row.cycles.length))
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Could not load circle payouts.') }
      finally { if (active) setLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [])

  const payoutCount = items.reduce((sum, item) => sum + item.cycles.length, 0)
  return <div className="content-wrap dashboard-page">
    <div className="page-title-row"><div><div className="eyebrow">BITCOIN · SIGNET</div><h1>Circle payouts</h1><p>Review a closed round, its XOF reconciliation, and the optional Signet test transfer for its recipient.</p></div><span className="network-badge"><i/>SIGNET</span></div>
    <section className="bitcoin-payout-intro"><div className="bitcoin-mark"><Bitcoin size={23}/></div><div><b>One payout record, two separate ledgers</b><p>The circle’s agreed payout stays in XOF. A Signet transfer is optional, uses test coins, and never marks an XOF payout as settled.</p></div><a href="/signet" className="tiny-action">Signet details <ExternalLink size={12}/></a></section>
    {error && <div className="page-alert" role="alert">{error}</div>}
    {loading ? <section className="section-card loading-state">Loading closed circle rounds…</section> : payoutCount ? <div className="bitcoin-payout-list">{items.map(({ circle, cycles }) => <section className="bitcoin-circle-card section-card" key={circle.id}><header><div><span className="eyebrow">CIRCLE</span><h2>{circle.name}</h2><p>{circle.memberCount} members · {money(circle.contributionXof)} per {circle.frequency === 'weekly' ? 'week' : 'month'}</p></div><Link to={`/app/cycles?circle=${encodeURIComponent(circle.id)}`} className="tiny-action">Open cycles <ArrowRight size={13}/></Link></header>
      {cycles.map((cycle) => {
        const recorded = cycle.entries?.reduce((sum, entry) => sum + entry.amountXof, 0) ?? 0
        const shortfall = Math.max(0, cycle.targetXof - recorded)
        const recipient = cycle.members.find((member) => member.id === cycle.payoutMemberId)
        const memberRecorded = recipient?.contribution?.amountXof ?? 0
        const memberDue = cycle.contributionDueXof ?? circle.contributionXof
        return <article className="bitcoin-round-card" key={cycle.id}><div className="bitcoin-round-summary"><div><span className="eyebrow">CLOSED ROUND · CONTRIBUTION DUE {date(cycle.dueAt)} · PAYOUT {date(cycle.payoutAt)}</span><h3>Payout to {recipient?.name ?? 'member'}</h3><p>Agreed XOF payout <b>{money(cycle.payoutAmountXof ?? 0)}</b> · Member contribution recorded {money(memberRecorded)} / due {money(memberDue)} · {recipient?.status === 'awaiting-confirmation' ? 'awaiting member confirmation' : recipient?.status === 'paid' ? 'member-confirmed' : recipient?.status === 'partial' ? 'partial contribution recorded' : recipient?.status === 'late' ? 'contribution not recorded by due date' : 'contribution pending'}</p><p>Recipient Signet address: {recipient?.signetAddress ? `${recipient.signetWalletConfirmed ? 'wallet-connected by member' : 'linked'} · ${recipient.signetAddress}` : 'not linked'}</p></div><div className="bitcoin-round-figures"><span><small>POOL RECORDED</small><b>{money(recorded)}</b></span><span><small>SHORTFALL</small><b>{money(shortfall)}</b></span></div></div>
          {readOnly && <div className="judge-round-note"><CircleAlert size={15}/> Fictional sample data · live wallet actions are disabled for this account.</div>}
          <SignetPayoutPanel groupId={circle.id} cycle={{ ...cycle, recorded, shortfall }} userId={user?.uid ?? ''} readOnly={readOnly}/>
        </article>
      })}</section>)}</div> : <section className="section-card bitcoin-payout-empty"><div className="bitcoin-mark"><Bitcoin size={24}/></div><h2>No closed round payouts yet</h2><p>Close a round in XOF first. Its recipient and agreed amount will appear here, ready for an optional Signet test transfer.</p><Link to="/app/cycles" className="primary-button compact">Go to cycles <ArrowRight size={15}/></Link></section>}
    <div className="bitcoin-notice"><CircleAlert size={18}/><div><b>Test network only</b><p>Signet coins have no real-world value. The wallet shows the network fee before approval. This transaction is separate from tontine contributions and XOF payout records.</p></div></div>
  </div>
}
