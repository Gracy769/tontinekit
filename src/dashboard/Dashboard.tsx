import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Bell, ChevronDown, CircleHelp, Clock3, Coins, Download, FileText, Fingerprint, LayoutDashboard, LogOut, Mail, Menu, Plus, Search, Settings2, ShieldCheck, Users, ChartNoAxesCombined, FileBarChart2, X, CalendarDays, CircleUserRound, History, Scale, FileUp } from 'lucide-react'
import type { Circle, Contribution } from '../lib/api'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnalyticsPage } from './AnalyticsPage'
import { ReportsPage } from './ReportsPage'
import { BitcoinPage } from './BitcoinPage'
import './Interactions.css'
import { CyclesPage } from './CyclesPage'
import { ImportPage } from './ImportPage'
import { RulesPage } from './RulesPage'
import { MemberCirclesPage } from './MemberCirclesPage'
import { AuditPage } from './AuditPage'
import { ReceiptPage } from './ReceiptPage'
import { AccountPage } from './AccountPage'
import { useI18n } from '../i18n/I18nContext'
import { cacheCircles, draftCount, readCachedCircles, recordContribution, syncDrafts } from '../lib/offline'

type PopoverName = 'search' | 'activity' | 'profile-top' | 'profile-sidebar' | null
export function Dashboard() {
  const { user, signOutUser } = useAuth()
  const { locale, setLocale, t } = useI18n()
  const [groups, setGroups] = useState<Circle[]>([])
  const location = useLocation()
  const navigate = useNavigate()
  const page = location.pathname.includes('/receipt/') ? 'receipt' : location.pathname.split('/').filter(Boolean).at(-1) ?? 'app'
  const isBitcoinPage = page === 'bitcoin' || page === 'wallet'
  const judgeMode = user?.email === import.meta.env.VITE_JUDGE_DEMO_EMAIL
  const showJudgeTour = judgeMode && sessionStorage.getItem('tontinekit.judge-tour-dismissed') !== '1'
  const storyCircle = groups.find((group) => group.name.toLocaleLowerCase().includes('dakar market')) ?? groups[0]
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showGroup, setShowGroup] = useState(false)
  const [showMember, setShowMember] = useState<string | null>(null)
  const [showContribution, setShowContribution] = useState<string | null>(null)
  const [showRotation, setShowRotation] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [popover, setPopover] = useState<PopoverName>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [pendingDrafts, setPendingDrafts] = useState(0)
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  const refresh = useCallback(async () => {
    setError('')
    try { const next = (await api.groups()).groups; setGroups(next); if (user) cacheCircles(user.uid, next) }
    catch (err) { const cached = user ? readCachedCircles(user.uid) : []; setGroups(cached); if (!cached.length) setError(err instanceof Error ? err.message : 'Could not load your circles.') }
    finally { setLoading(false) }
  }, [user])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (!user) return
    const update = () => setPendingDrafts(draftCount(user.uid))
    update(); window.addEventListener('tontinekit-offline-change', update)
    const online = () => { void syncDrafts(user.uid).then((count) => { update(); if (count) void refresh() }) }
    const offline = () => setIsOnline(false); const backOnline = () => { setIsOnline(true); online() }
    window.addEventListener('offline', offline); window.addEventListener('online', backOnline)
    return () => { window.removeEventListener('tontinekit-offline-change', update); window.removeEventListener('offline', offline); window.removeEventListener('online', backOnline) }
  }, [user, refresh])

  const totals = useMemo(() => groups.reduce((acc, group) => ({ total: acc.total + group.totalXof, members: acc.members + group.memberCount }), { total: 0, members: 0 }), [groups])
  const contributions = useMemo(() => groups.flatMap((group) => group.recentContributions.map((item) => ({ ...item, groupName: group.name }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6), [groups])
  const searchResults = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase()
    const results = groups.flatMap((group) => {
      const circleMatch = !query || group.name.toLocaleLowerCase().includes(query)
      const circle = circleMatch ? [{ title: group.name, detail: `Circle · ${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'}`, key: `circle-${group.id}` }] : []
      const members = group.members.filter((member) => !query || member.displayName.toLocaleLowerCase().includes(query)).map((member) => ({ title: member.displayName, detail: `Member · ${group.name}`, key: `member-${member.id}` }))
      const records = group.recentContributions.filter((item) => !query || `${item.memberName} ${item.note ?? ''} ${item.amountXof} ${group.name}`.toLocaleLowerCase().includes(query)).map((item) => ({ title: `${formatXof(item.amountXof)} · ${item.memberName}`, detail: `Contribution · ${group.name}`, key: `record-${item.id}` }))
      return [...circle, ...members, ...records]
    })
    return results.slice(0, 6)
  }, [groups, searchTerm])

  useEffect(() => {
    if (!popover) return
    const dismiss = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-dashboard-popover]')) setPopover(null)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPopover(null) }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape) }
  }, [popover])

  const openProfile = () => { setPopover(null); navigate('/app/account') }

  const submitGroup = async (data: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number }) => {
    setBusy(true); setError('')
    try { await api.createGroup(data); setShowGroup(false); await refresh() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not create the circle.') }
    finally { setBusy(false) }
  }

  const submitMember = async (groupId: string, name: string) => {
    setBusy(true)
    try { await api.addMember(groupId, name); setShowMember(null); await refresh() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not add the member.') }
    finally { setBusy(false) }
  }

  const submitContribution = async (groupId: string, memberId: string, amount: number, note: string) => {
    setBusy(true)
    try { const result = await recordContribution(user!.uid, groupId, { memberId, amountXof: amount, note, clientRequestId: crypto.randomUUID() }); setShowContribution(null); if (result.queued) setError('Saved on this device. It will sync when you are back online.'); await refresh() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not record the contribution.') }
    finally { setBusy(false) }
  }

  const title = ({ app: 'Overview', circles: 'My circles', activity: 'Activity', analytics: 'Analytics', reports: 'Reports', cycles: 'Cycles', memberships: 'My memberships', audit: 'History', import: 'Import ledger', rules: 'Rules & payout order', account: 'Profile & settings', receipt: 'Contribution receipt', bitcoin: 'Signet payments', wallet: 'Signet payments' } as Record<string, string>)[page] ?? 'Overview'

  return <div className="app-frame">
    <aside className={`sidebar${mobileNav ? ' open' : ''}`}>
      <div className="sidebar-brand"><Brand /><button className="nav-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="workspace-label">{t('workspace')}</div>
      <nav className="side-nav">
        <Link className={`side-link${page === 'app' ? ' active' : ''}`} to="/app" onClick={() => setMobileNav(false)}><LayoutDashboard size={18} />{t('nav.overview')}</Link>
        <Link className={`side-link${page === 'circles' ? ' active' : ''}`} to="/app/circles" onClick={() => setMobileNav(false)}><Users size={18} />{t('nav.circles')}</Link>
        <Link className={`side-link${page === 'activity' ? ' active' : ''}`} to="/app/activity" onClick={() => setMobileNav(false)}><Clock3 size={18} />{t('nav.activity')}</Link>
        <Link className={`side-link${page === 'analytics' ? ' active' : ''}`} to="/app/analytics" onClick={() => setMobileNav(false)}><ChartNoAxesCombined size={18} />{t('nav.analytics')}</Link>
        <Link className={`side-link${page === 'reports' ? ' active' : ''}`} to="/app/reports" onClick={() => setMobileNav(false)}><FileBarChart2 size={18} />{t('nav.reports')}</Link>
        <Link className={`side-link${page === 'cycles' ? ' active' : ''}`} to="/app/cycles" onClick={() => setMobileNav(false)}><CalendarDays size={18} />{t('nav.cycles')}</Link>
        <Link className={`side-link${page === 'memberships' ? ' active' : ''}`} to="/app/memberships" onClick={() => setMobileNav(false)}><CircleUserRound size={18} />{t('nav.memberships')}</Link>
        <Link className={`side-link${page === 'audit' ? ' active' : ''}`} to="/app/audit" onClick={() => setMobileNav(false)}><History size={18} />{t('nav.audit')}</Link>
        <Link className={`side-link${page === 'import' ? ' active' : ''}`} to="/app/import" onClick={() => setMobileNav(false)}><FileUp size={18} />{t('nav.import')}</Link>
        <Link className={`side-link${page === 'rules' ? ' active' : ''}`} to="/app/rules" onClick={() => setMobileNav(false)}><Scale size={18} />{t('nav.rules')}</Link>
      </nav>
      <div className="side-separator" />
      <div className="workspace-label">{t('account')}</div>
      <nav className="side-nav">
        <Link className={`side-link${isBitcoinPage ? ' active' : ''}`} to="/app/bitcoin" onClick={() => setMobileNav(false)}><Coins size={18} />{t('nav.signet')}</Link>
        <Link className={`side-link${page === 'account' ? ' active' : ''}`} to="/app/account" onClick={() => setMobileNav(false)}><Settings2 size={18} />{t('nav.account')}</Link>
        <Link className="side-link" to="/help" onClick={() => setMobileNav(false)}><CircleHelp size={18} />{t('nav.help')}</Link>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><ShieldCheck size={16} /></div><strong>Your circle stays yours.</strong><span>Circle data is scoped to the signed-in organizer.</span><Link to="/security">Security model <ArrowRight size={13} /></Link></div>
        <div className="sidebar-profile-anchor" data-dashboard-popover>
          <button className="profile-row" onClick={() => setPopover(popover === 'profile-sidebar' ? null : 'profile-sidebar')} aria-expanded={popover === 'profile-sidebar'} aria-haspopup="menu"><div className="avatar">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</div><span className="profile-copy"><b>{user?.displayName || 'Member'}</b><small>{user?.email}</small></span><ChevronDown size={16} /></button>
          {popover === 'profile-sidebar' && <AccountMenu userName={user?.displayName || 'Member'} email={user?.email ?? ''} onEdit={openProfile} onReset={() => { setPopover(null); navigate('/app/account#security') }} onSignOut={() => void signOutUser()} placement="sidebar" />}
        </div>
      </div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area" id="overview">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>{title}</b></div>
        <div className="top-actions">
          {pendingDrafts > 0 && <span className="draft-sync-indicator" title="Contribution drafts waiting to sync">{pendingDrafts} pending</span>}
          <button className="top-icon language-toggle" onClick={() => setLocale(locale === 'en' ? 'fr' : 'en')} aria-label="Change language">{locale.toUpperCase()}</button>
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-icon" aria-label="Search circles and records" aria-expanded={popover === 'search'} onClick={() => setPopover(popover === 'search' ? null : 'search')}><Search size={18} /></button>
            {popover === 'search' && <div className="dashboard-popover search-popover"><label className="search-field"><Search size={15} /><input autoFocus value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search circles or members" aria-label="Search circles, members, and records" /><button onClick={() => { setSearchTerm(''); setPopover(null) }} aria-label="Close search"><X size={15} /></button></label><div className="popover-heading">{searchTerm.trim() ? 'MATCHING RECORDS' : 'YOUR CIRCLES'}</div>{searchResults.length ? <div className="search-results">{searchResults.map((result) => <button key={result.key} onClick={() => { setPopover(null); navigate(result.key.startsWith('record-') ? '/app/reports' : '/app/circles') }}><span><b>{result.title}</b><small>{result.detail}</small></span><ArrowRight size={14} /></button>)}</div> : <p className="popover-empty">{loading ? 'Loading your records…' : searchTerm.trim() ? 'No circles or records match that search.' : 'Create a circle to make it searchable here.'}</p>}</div>}
          </div>
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-icon notification" aria-label="Recent activity" aria-expanded={popover === 'activity'} onClick={() => setPopover(popover === 'activity' ? null : 'activity')}><Bell size={18} />{contributions.length > 0 && <i />}</button>
            {popover === 'activity' && <div className="dashboard-popover activity-popover"><div className="popover-title"><span>Recent activity</span><button onClick={() => setPopover(null)} aria-label="Close activity"><X size={15} /></button></div>{contributions.length ? <div className="notification-list">{contributions.slice(0, 4).map((item) => <div className="notification-row" key={item.id}><span className="notification-dot"><Coins size={14} /></span><span><b>{item.memberName} · {formatXof(item.amountXof)}</b><small>{item.groupName} · {formatDate(item.createdAt)}</small></span></div>)}</div> : <div className="popover-empty"><b>You’re all caught up.</b><span>Contribution entries you add will appear here.</span></div>}<button className="popover-footer-link" onClick={() => { setPopover(null); navigate('/app/activity') }}>View contribution records <ArrowRight size={14} /></button></div>}
          </div>
          <div className="top-divider" />
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-user" onClick={() => setPopover(popover === 'profile-top' ? null : 'profile-top')} aria-label="Open profile menu" aria-expanded={popover === 'profile-top'} aria-haspopup="menu">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</button>
            {popover === 'profile-top' && <AccountMenu userName={user?.displayName || 'Member'} email={user?.email ?? ''} onEdit={openProfile} onReset={() => { setPopover(null); navigate('/app/account#security') }} onSignOut={() => void signOutUser()} placement="top" />}
          </div>
        </div>
      </header>
      <div className="content-wrap">
        {judgeMode && <div className="judge-readonly-banner"><span><ShieldCheck size={15}/><b>Judge mode · fictional sample data · read-only</b></span><span>Changes to circle records are disabled for this account.</span></div>}
        {!isOnline && <div className="offline-banner" role="status">Offline mode · cached circles are available. New contribution records will be saved on this device and synced when the connection returns.</div>}
        {page === 'app' && <section className="welcome-row"><div><div className="eyebrow">{formatHeaderDate()}</div><h1>Good day, {firstName(user?.displayName || user?.email || 'there')} <span className="greeting-spark">✳</span></h1><p>Here’s what’s happening in your savings circles.</p></div><button className="primary-button compact" onClick={() => setShowGroup(true)}><Plus size={17} /> New circle</button></section>}
        {['circles', 'activity'].includes(page) && <section className="welcome-row"><div><div className="eyebrow">YOUR SAVINGS WORKSPACE</div><h1>{title}</h1><p>{page === 'circles' ? 'Manage circles, members, contribution schedules, and rotation plans.' : 'Review the contribution timeline across your circles.'}</p></div>{page === 'circles' && <button className="primary-button compact" onClick={() => setShowGroup(true)}><Plus size={17} /> New circle</button>}</section>}
        {error && <div className="page-alert" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={16} /></button></div>}

        {page === 'analytics' && <AnalyticsPage />}
        {showJudgeTour && page === 'cycles' && <JudgeStoryCard step={2} title="Reconcile the round" detail="Compare the planned pool with recorded entries, shortfalls, and confirmations." narration="“The organizer can see the expected total beside what has actually been entered. A recorded amount is not treated as confirmed until the member confirms it.”" action="Trace a correction" to="/app/reports?story=1" dismiss={() => { sessionStorage.setItem('tontinekit.judge-tour-dismissed', '1'); navigate('/app') }} />}
        {showJudgeTour && page === 'reports' && <JudgeStoryCard step={3} title="Keep a visible record" detail="Corrections retain the previous value and the reason, so the ledger has an audit trail." narration="“If a record needs fixing, the history preserves what changed and why. That makes the organizer’s ledger easier to review later.”" action="See the Signet boundary" to="/app/bitcoin?story=1" dismiss={() => { sessionStorage.setItem('tontinekit.judge-tour-dismissed', '1'); navigate('/app') }} />}
        {showJudgeTour && isBitcoinPage && <JudgeStoryCard step={4} title="Show what Signet proves" detail="A verified receipt can show a Signet txid, matching output, and confirmation status." narration="“This verifies a Bitcoin test-network transaction only. It does not prove that XOF changed hands or that a tontine payout settled.”" action="Finish with security & impact" to="/security" dismiss={() => { sessionStorage.setItem('tontinekit.judge-tour-dismissed', '1'); navigate('/app') }} />}
        {page === 'reports' && <ReportsPage />}
        {isBitcoinPage && <BitcoinPage />}
        {page === 'cycles' && <CyclesPage />}
        {page === 'memberships' && <MemberCirclesPage />}
        {page === 'audit' && <AuditPage />}
        {page === 'import' && <ImportPage />}
        {page === 'rules' && <RulesPage />}
        {page === 'receipt' && <ReceiptPage />}
        {page === 'account' && <AccountPage />}

        {page === 'app' && <section className="stat-grid">
          <article className="stat-card"><div className="stat-heading">Total recorded <span className="stat-icon sand"><Coins size={17} /></span></div><div className="stat-value">{formatXof(totals.total)}</div><div className="stat-foot"><span className="muted-dot" />Across your circles</div><div className="mini-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
          <article className="stat-card"><div className="stat-heading">Active circles <span className="stat-icon sage"><Users size={17} /></span></div><div className="stat-value">{groups.length.toString().padStart(2, '0')}</div><div className="stat-foot"><span className="muted-dot" />Groups you manage</div><div className="stat-watermark"><Users size={60} strokeWidth={1.2} /></div></article>
          <article className="stat-card"><div className="stat-heading">People in your circles <span className="stat-icon lilac"><Fingerprint size={17} /></span></div><div className="stat-value">{totals.members.toString().padStart(2, '0')}</div><div className="stat-foot"><span className="muted-dot" />Member records</div><div className="member-dots"><i /><i /><i /><i /><i /><span>+{Math.max(0, totals.members - 5)}</span></div></article>
        </section>}

        {showJudgeTour && page === 'app' && <JudgeStoryCard step={1} title="Start with one circle" detail={storyCircle ? `${storyCircle.name} · ${storyCircle.memberCount} members · ${formatXof(storyCircle.totalXof)} recorded` : 'Loading the fictional sample circle…'} narration="“I’m following one organizer’s circle to see whether the round’s contributions add up, and which entries still need attention.”" action="Follow this circle" to={storyCircle ? `/app/cycles?circle=${encodeURIComponent(storyCircle.id)}&story=1` : '/app/cycles'} dismiss={() => { sessionStorage.setItem('tontinekit.judge-tour-dismissed', '1'); navigate('/app') }} />}

        {['app', 'circles'].includes(page) && <section className={`dashboard-grid${page === 'circles' ? ' circles-only' : ''}`}>
          <div className="section-card circles-card" id="circles">
            <div className="card-heading"><div><h2>Your circles</h2><p>Manage contributions and member records.</p></div><button className="text-button" onClick={() => setShowGroup(true)}>Create a circle <ArrowRight size={15} /></button></div>
            {loading ? <div className="loading-state">Loading your circles…</div> : groups.length ? <div className="circle-list">{groups.slice(0, 3).map((group) => <CircleRow key={group.id} group={group} highlighted={showJudgeTour && group.id === storyCircle?.id} onMembers={() => setShowMember(group.id)} onContribution={() => setShowContribution(group.id)} onRotation={() => setShowRotation(group.id)} />)}</div> : <div className="empty-state"><div className="empty-illustration"><div className="empty-circle"><Users size={25} /></div><span className="empty-spark">✳</span><span className="empty-line one" /><span className="empty-line two" /></div><strong>Your first circle starts here</strong><p>Create a group to organize contributions, keep clear records, and stay in sync.</p><button className="outline-button" onClick={() => setShowGroup(true)}><Plus size={16} /> Create a circle</button></div>}
          </div>
        </section>
        }

        {['app', 'activity'].includes(page) && <section className="section-card activity-card" id="activity">
          <div className="card-heading"><div><h2>Recent contributions</h2><p>The latest records across your circles.</p></div><button className="icon-button export-button" title="Export records" onClick={() => exportCsv(contributions)}><Download size={17} /></button></div>
          {contributions.length ? <div className="table-scroll"><table><thead><tr><th>MEMBER</th><th>CIRCLE</th><th>DATE</th><th>NOTE</th><th className="amount-col">AMOUNT</th></tr></thead><tbody>{contributions.map((item) => <tr key={item.id}><td><span className="table-avatar">{item.memberName.slice(0, 1).toUpperCase()}</span><b>{item.memberName}</b></td><td><span className="circle-name-cell">{item.groupName}</span></td><td>{formatDate(item.createdAt)}</td><td>{item.note || '—'}</td><td className="amount-col"><b>{formatXof(item.amountXof)}</b></td></tr>)}</tbody></table></div> : <div className="empty-activity"><FileText size={19} /><span>Contribution records will show here.</span></div>}
        </section>}
        {page === 'app' && <footer className="dashboard-footer"><span><ShieldCheck size={14} /> Your records are encrypted in transit and protected by your account.</span><span>Bitcoin transfers use Signet only; test coins have no real-world value.</span></footer>}
      </div>
    </main>
    {showGroup && <Modal title="Create a circle" subtitle="Set the contribution rhythm for your group." close={() => setShowGroup(false)}><GroupForm submit={submitGroup} busy={busy} /></Modal>}
    {showMember && <Modal title="Manage circle members" subtitle="Add members and create private, expiring invitation links." close={() => setShowMember(null)}><MembersPanel group={groups.find((item) => item.id === showMember)} busy={busy} submit={(name) => void submitMember(showMember, name)} /></Modal>}
    {showContribution && <Modal title="Record a contribution" subtitle="Add an XOF contribution to the circle ledger." close={() => setShowContribution(null)}><ContributionForm group={groups.find((item) => item.id === showContribution)} busy={busy} submit={(memberId, amount, note) => void submitContribution(showContribution, memberId, amount, note)} /></Modal>}
    {showRotation && <Modal title="Payout rotation" subtitle="A planning view based on the member order in this circle." close={() => setShowRotation(null)}><RotationPlan group={groups.find((item) => item.id === showRotation)} /></Modal>}
  </div>
}

function JudgeStoryCard({ step, title, detail, narration, action, to, dismiss }: { step: number; title: string; detail: string; narration: string; action: string; to: string; dismiss: () => void }) {
  return <section className="judge-story section-card" aria-label={`Three minute walkthrough, step ${step} of 4`}>
    <div className="judge-story-top"><span className="eyebrow">THREE-MINUTE WALKTHROUGH · STEP {step} OF 4</span><button className="tiny-action" onClick={dismiss}>End walkthrough</button></div>
    <div className="judge-story-body"><div><h2>{title}</h2><p>{detail}</p></div><blockquote><small>SUGGESTED NARRATION</small>{narration}</blockquote>
      <div className="judge-story-actions"><Link className="primary-button compact" to={to}>{action}<ArrowRight size={14}/></Link><span>Fictional sample data · Bitcoin is Signet testnet only</span></div>
    </div>
  </section>
}

function CircleRow({ group, highlighted = false, onMembers, onContribution, onRotation }: { group: Circle; highlighted?: boolean; onMembers: () => void; onContribution: () => void; onRotation: () => void }) {
  const initials = group.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const cycleStart = new Date()
  if (group.frequency === 'monthly') { cycleStart.setDate(1); cycleStart.setHours(0, 0, 0, 0) }
  else { cycleStart.setDate(cycleStart.getDate() - ((cycleStart.getDay() + 6) % 7)); cycleStart.setHours(0, 0, 0, 0) }
  const recordedThisCycle = new Set(group.recentContributions.filter((item) => new Date(item.createdAt) >= cycleStart).map((item) => item.memberId)).size
  return <article className={`circle-row${highlighted ? ' story-circle-focus' : ''}`}><div className="circle-mark">{initials || 'TC'}</div><div className="circle-main"><div className="circle-title-line"><h3>{group.name}</h3><span className="status-pill"><i />Active</span></div><p>{formatXof(group.contributionXof)} / {group.frequency === 'weekly' ? 'week' : 'month'} <span>·</span> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</p><small className="cycle-progress">This {group.frequency === 'weekly' ? 'week' : 'month'}: {recordedThisCycle} of {group.memberCount} contributions recorded</small></div><div className="circle-total"><small>RECORDED</small><b>{formatXof(group.totalXof)}</b></div><div className="circle-actions"><button onClick={onMembers}><Users size={15} /> Members</button><button onClick={onContribution}><Plus size={15} /> Record</button><button onClick={onRotation}><Clock3 size={15} /> Plan rotation</button></div></article>
}

function RotationPlan({ group }: { group?: Circle }) {
  if (!group) return <div className="form-hint">Circle not found. Close this window and try again.</div>
  const pool = group.contributionXof * group.memberCount
  const nextCycle = (index: number) => {
    const date = new Date()
    if (group.frequency === 'weekly') date.setDate(date.getDate() + (index + 1) * 7)
    else date.setMonth(date.getMonth() + index + 1)
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
  }
  return <div className="rotation-plan"><div className="rotation-summary"><span>Estimated pool per round</span><strong>{formatXof(pool)}</strong><small>{group.memberCount} members × {formatXof(group.contributionXof)} each</small></div>{group.members.length ? <ol>{group.members.map((member, index) => <li key={member.id}><span className="rotation-number">{String(index + 1).padStart(2, '0')}</span><span><b>{member.displayName}</b><small>Planned turn {nextCycle(index)}</small></span></li>)}</ol> : <div className="form-hint">Add members to preview the payout order.</div>}<p className="rotation-note">Planning estimate only. It does not move money or record a payout. Edit the member list to change the order.</p></div>
}

function AccountMenu({ userName, email, onEdit, onReset, onSignOut, placement }: { userName: string; email: string; onEdit: () => void; onReset: () => void; onSignOut: () => void; placement: 'top' | 'sidebar' }) {
  return <div className={`dashboard-popover profile-popover profile-popover-${placement}`} role="menu" aria-label="Profile options">
    <div className="profile-popover-person"><div className="avatar">{userName.slice(0, 1).toUpperCase()}</div><span><b>{userName}</b><small>{email}</small></span></div>
    <button role="menuitem" onClick={onEdit}><Settings2 size={15} /><span>Profile and account</span><ArrowRight size={13} /></button>
    <button role="menuitem" onClick={onReset}><Mail size={15} /><span>Password reset</span><ArrowRight size={13} /></button>
    <button role="menuitem" className="profile-signout" onClick={onSignOut}><LogOut size={15} /><span>Sign out</span></button>
  </div>
}

function Modal({ title, subtitle, close, children }: { title: string; subtitle: string; close: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}><section className="modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={close} aria-label="Close"><X size={18} /></button><div className="eyebrow">TONTINEKIT</div><h2>{title}</h2><p>{subtitle}</p>{children}</section></div>
}

function GroupForm({ submit, busy }: { submit: (data: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number }) => Promise<void>; busy: boolean }) {
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [frequency, setFrequency] = useState<'weekly' | 'monthly'>('weekly')
  const [dueDay, setDueDay] = useState(5)
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); void submit({ name, contributionXof: Number(amount), frequency, dueDay }) }}><label>Circle name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Les Bâtisseuses" required minLength={2} maxLength={80} /></label><label>Contribution amount (XOF)<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="10,000" min="1" max="100000000" required /></label><label>Contribution schedule<select value={frequency} onChange={(e) => { const next = e.target.value as 'weekly' | 'monthly'; setFrequency(next); setDueDay(next === 'weekly' ? 5 : 1) }}><option value="weekly">Every week</option><option value="monthly">Every month</option></select></label><label>Due {frequency === 'weekly' ? 'weekday' : 'day of month'}<select value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))}>{(frequency === 'weekly' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : Array.from({ length: 28 }, (_, i) => `Day ${i + 1}`)).map((label, index) => <option value={frequency === 'weekly' ? index : index + 1} key={label}>{label}</option>)}</select></label><button className="primary-button" disabled={busy}>{busy ? 'Creating…' : 'Create circle'} <ArrowRight size={16} /></button></form>
}
function MembersPanel({ group, submit, busy }: { group?: Circle; submit: (name: string) => void; busy: boolean }) {
  const [name, setName] = useState(''); const [message, setMessage] = useState('')
  const invite = async (memberId: string) => { try { const result = await api.createInvite(group!.id, memberId); const url = `${location.origin}/join/${result.token}`; await navigator.clipboard.writeText(url); setMessage(`Invitation copied. It expires in ${result.expiresInDays} days.`) } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not create invitation.') } }
  return <div className="modal-form">{group?.members.length ? <div className="member-invite-list">{group.members.map((member) => <div key={member.id}><span><b>{member.displayName}</b><small>{member.joined ? 'Account linked' : 'Not joined yet'}</small></span><button type="button" className="outline-button" onClick={() => void invite(member.id)}>Create invite link</button></div>)}</div> : <div className="form-hint">Add a member to create an invitation.</div>}{message && <div className="form-message success" role="status">{message}</div>}<form onSubmit={(event) => { event.preventDefault(); submit(name); setName('') }}><label>Member name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aminata Fall" required minLength={2} maxLength={80} /></label><button className="primary-button" disabled={busy}>{busy ? 'Adding…' : 'Add member'} <ArrowRight size={16} /></button></form></div>
}
function ContributionForm({ group, submit, busy }: { group?: Circle; submit: (memberId: string, amount: number, note: string) => void; busy: boolean }) {
  const [memberId, setMemberId] = useState(group?.members[0]?.id ?? ''); const [amount, setAmount] = useState(String(group?.contributionXof ?? '')); const [note, setNote] = useState('')
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); submit(memberId, Number(amount), note) }}><label>Member<select value={memberId} onChange={(e) => setMemberId(e.target.value)} required><option value="" disabled>Select a member</option>{group?.members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>{!group?.members.length && <div className="form-hint">Add at least one member to this circle before recording a contribution.</div>}<label>Amount (XOF)<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min="1" max="100000000" required /></label><label>Note <span className="optional">Optional</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Week 1 contribution" maxLength={120} /></label><button className="primary-button" disabled={busy || !group?.members.length}>{busy ? 'Saving…' : 'Save contribution'} <ArrowRight size={16} /></button></form>
}

function firstName(name: string) { const first = name.split(/[\s@]/)[0]; return first ? first[0].toUpperCase() + first.slice(1) : 'there' }
function formatHeaderDate() { return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase() }
function formatXof(amount: number) { return `${new Intl.NumberFormat('fr-SN', { maximumFractionDigits: 0 }).format(amount)} XOF` }
function formatDate(value: string) { return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) }
function exportCsv(items: Array<Contribution & { groupName: string }>) { const rows = [['Member', 'Circle', 'Date', 'Amount (XOF)', 'Note'], ...items.map((item) => [item.memberName, item.groupName, item.createdAt, String(item.amountXof), item.note ?? ''])]; const escapeCell = (cell: string) => { const safe = /^[\s]*[=+\-@]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }; const blob = new Blob([rows.map((row) => row.map(escapeCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'tontinekit-contributions.csv'; link.click(); URL.revokeObjectURL(link.href) }
