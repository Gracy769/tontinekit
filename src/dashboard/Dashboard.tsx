import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Bell, Check, CircleHelp, Clock3, Coins, Download, FileText, Fingerprint, LayoutDashboard, LogOut, Menu, Plus, Search, Settings2, ShieldCheck, Users, WalletCards, X } from 'lucide-react'
import type { Circle, Contribution } from '../lib/api'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'

type WalletState = { address: string; network: 'signet' }

export function Dashboard() {
  const { user, signOutUser } = useAuth()
  const [groups, setGroups] = useState<Circle[]>([])
  const [wallet, setWallet] = useState<WalletState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showGroup, setShowGroup] = useState(false)
  const [showMember, setShowMember] = useState<string | null>(null)
  const [showContribution, setShowContribution] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [walletBusy, setWalletBusy] = useState(false)

  const refresh = useCallback(async () => {
    setError('')
    try { setGroups((await api.groups()).groups) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load your circles.') }
    try { setWallet((await api.wallet()).wallet) } catch { setWallet(null) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  const totals = useMemo(() => groups.reduce((acc, group) => ({ total: acc.total + group.totalXof, members: acc.members + group.memberCount }), { total: 0, members: 0 }), [groups])
  const contributions = useMemo(() => groups.flatMap((group) => group.recentContributions.map((item) => ({ ...item, groupName: group.name }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6), [groups])

  const submitGroup = async (data: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly' }) => {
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
    try { await api.addContribution(groupId, memberId, amount, note); setShowContribution(null); await refresh() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not record the contribution.') }
    finally { setBusy(false) }
  }

  const connectWallet = async () => {
    setWalletBusy(true); setError('')
    try {
      const provider = window.LeatherProvider
      if (!provider) throw new Error('Install Leather Wallet to link a Bitcoin Signet address.')
      const addresses = await provider.request('getAddresses') as { result?: { addresses?: Array<{ address: string; symbol?: string }> } }
      const address = addresses.result?.addresses?.find((item) => item.symbol === 'BTC')?.address ?? addresses.result?.addresses?.[0]?.address
      if (!address) throw new Error('Leather did not return a Bitcoin address.')
      const { challengeId, message } = await api.walletChallenge(address)
      const signed = await provider.request('signMessage', { message, network: 'signet', paymentType: 'p2wpkh' }) as { result?: { signature?: string } }
      const signature = signed.result?.signature
      if (!signature) throw new Error('The wallet did not return a signature.')
      const linked = await api.verifyWallet({ challengeId, address, signature })
      setWallet(linked)
    } catch (err) { setError(err instanceof Error ? err.message : 'Wallet authentication did not complete.') }
    finally { setWalletBusy(false) }
  }

  const disconnectWallet = async () => { await api.unlinkWallet(); setWallet(null) }

  return <div className="app-frame">
    <aside className={`sidebar${mobileNav ? ' open' : ''}`}>
      <div className="sidebar-brand"><Brand /><button className="nav-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">
        <a className="side-link active" href="#overview"><LayoutDashboard size={18} />Overview</a>
        <a className="side-link" href="#circles"><Users size={18} />My circles</a>
        <a className="side-link" href="#activity"><Clock3 size={18} />Activity</a>
      </nav>
      <div className="side-separator" />
      <div className="workspace-label">ACCOUNT</div>
      <nav className="side-nav">
        <a className="side-link" href="#wallet"><WalletCards size={18} />Bitcoin wallet <span className={`nav-dot${wallet ? ' connected' : ''}`} /></a>
        <a className="side-link" href="#settings"><Settings2 size={18} />Account</a>
        <a className="side-link" href="#help"><CircleHelp size={18} />Help center</a>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card" id="help"><div className="help-icon"><ShieldCheck size={16} /></div><strong>Your circle stays yours.</strong><span>Only your account can view records in this version.</span><a href="/privacy">Security overview <ArrowRight size={13} /></a></div>
        <button id="settings" className="profile-row" onClick={() => void signOutUser()}><div className="avatar">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</div><span className="profile-copy"><b>{user?.displayName || 'Member'}</b><small>{user?.email}</small></span><LogOut size={16} /></button>
      </div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area" id="overview">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>Overview</b></div>
        <div className="top-actions"><button className="top-icon" aria-label="Search"><Search size={18} /></button><button className="top-icon notification" aria-label="Notifications"><Bell size={18} /><i /></button><div className="top-divider" /><div className="top-user">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</div></div>
      </header>
      <div className="content-wrap">
        <section className="welcome-row"><div><div className="eyebrow">{formatHeaderDate()}</div><h1>Good day, {firstName(user?.displayName || user?.email || 'there')} <span className="greeting-spark">✳</span></h1><p>Here’s what’s happening in your savings circles.</p></div><button className="primary-button compact" onClick={() => setShowGroup(true)}><Plus size={17} /> New circle</button></section>

        {error && <div className="page-alert" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={16} /></button></div>}

        <section className="stat-grid">
          <article className="stat-card"><div className="stat-heading">Total recorded <span className="stat-icon sand"><Coins size={17} /></span></div><div className="stat-value">{formatXof(totals.total)}</div><div className="stat-foot"><span className="muted-dot" />Across your circles</div><div className="mini-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
          <article className="stat-card"><div className="stat-heading">Active circles <span className="stat-icon sage"><Users size={17} /></span></div><div className="stat-value">{groups.length.toString().padStart(2, '0')}</div><div className="stat-foot"><span className="muted-dot" />Groups you manage</div><div className="stat-watermark"><Users size={60} strokeWidth={1.2} /></div></article>
          <article className="stat-card"><div className="stat-heading">People in your circles <span className="stat-icon lilac"><Fingerprint size={17} /></span></div><div className="stat-value">{totals.members.toString().padStart(2, '0')}</div><div className="stat-foot"><span className="muted-dot" />Member records</div><div className="member-dots"><i /><i /><i /><i /><i /><span>+{Math.max(0, totals.members - 5)}</span></div></article>
        </section>

        <section className="dashboard-grid">
          <div className="section-card circles-card" id="circles">
            <div className="card-heading"><div><h2>Your circles</h2><p>Manage contributions and member records.</p></div><button className="text-button" onClick={() => setShowGroup(true)}>Create a circle <ArrowRight size={15} /></button></div>
            {loading ? <div className="loading-state">Loading your circles…</div> : groups.length ? <div className="circle-list">{groups.slice(0, 3).map((group) => <CircleRow key={group.id} group={group} onMembers={() => setShowMember(group.id)} onContribution={() => setShowContribution(group.id)} />)}</div> : <div className="empty-state"><div className="empty-illustration"><div className="empty-circle"><Users size={25} /></div><span className="empty-spark">✳</span><span className="empty-line one" /><span className="empty-line two" /></div><strong>Your first circle starts here</strong><p>Create a group to organize contributions, keep clear records, and stay in sync.</p><button className="outline-button" onClick={() => setShowGroup(true)}><Plus size={16} /> Create a circle</button></div>}
          </div>
          <div className="section-card wallet-card" id="wallet">
            <div className="card-heading"><div><h2>Bitcoin identity</h2><p>Link a Signet wallet to verify ownership.</p></div><span className="network-badge"><i />SIGNET</span></div>
            <div className="wallet-art"><div className="wallet-orbit orbit-a"/><div className="wallet-orbit orbit-b"/><div className="wallet-coin">₿</div><div className="wallet-ping"><Check size={13} /></div></div>
            {wallet ? <div className="linked-wallet"><div><b>{shortAddress(wallet.address)}</b><small>Verified Bitcoin wallet · Signet</small></div><button className="disconnect-link" onClick={disconnectWallet}>Disconnect</button></div> : <><p className="wallet-description">Use a message signature to prove control of a Bitcoin address. No transaction or network fee is needed.</p><button className="dark-button" onClick={() => void connectWallet()} disabled={walletBusy}>{walletBusy ? 'Waiting for wallet…' : 'Connect Leather Wallet'}<ArrowRight size={16} /></button><div className="wallet-support">Leather Wallet required <span>·</span> <a href="https://leather.io/" target="_blank" rel="noreferrer">Get the wallet</a></div></>}
          </div>
        </section>

        <section className="section-card activity-card" id="activity">
          <div className="card-heading"><div><h2>Recent contributions</h2><p>The latest records across your circles.</p></div><button className="icon-button export-button" title="Export records" onClick={() => exportCsv(contributions)}><Download size={17} /></button></div>
          {contributions.length ? <div className="table-scroll"><table><thead><tr><th>MEMBER</th><th>CIRCLE</th><th>DATE</th><th>NOTE</th><th className="amount-col">AMOUNT</th></tr></thead><tbody>{contributions.map((item) => <tr key={item.id}><td><span className="table-avatar">{item.memberName.slice(0, 1).toUpperCase()}</span><b>{item.memberName}</b></td><td><span className="circle-name-cell">{item.groupName}</span></td><td>{formatDate(item.createdAt)}</td><td>{item.note || '—'}</td><td className="amount-col"><b>{formatXof(item.amountXof)}</b></td></tr>)}</tbody></table></div> : <div className="empty-activity"><FileText size={19} /><span>Contribution records will show here.</span></div>}
        </section>
        <footer className="dashboard-footer"><span><ShieldCheck size={14} /> Your records are encrypted in transit and protected by your account.</span><span>All wallet signatures use Bitcoin Signet; Signet funds have no real-world value.</span></footer>
      </div>
    </main>
    {showGroup && <Modal title="Create a circle" subtitle="Set the contribution rhythm for your group." close={() => setShowGroup(false)}><GroupForm submit={submitGroup} busy={busy} /></Modal>}
    {showMember && <Modal title="Add a member" subtitle="Add a person to this circle’s private records." close={() => setShowMember(null)}><MemberForm busy={busy} submit={(name) => void submitMember(showMember, name)} /></Modal>}
    {showContribution && <Modal title="Record a contribution" subtitle="Add an XOF contribution to the circle ledger." close={() => setShowContribution(null)}><ContributionForm group={groups.find((item) => item.id === showContribution)} busy={busy} submit={(memberId, amount, note) => void submitContribution(showContribution, memberId, amount, note)} /></Modal>}
  </div>
}

function CircleRow({ group, onMembers, onContribution }: { group: Circle; onMembers: () => void; onContribution: () => void }) {
  const initials = group.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  return <article className="circle-row"><div className="circle-mark">{initials || 'TC'}</div><div className="circle-main"><div className="circle-title-line"><h3>{group.name}</h3><span className="status-pill"><i />Active</span></div><p>{formatXof(group.contributionXof)} / {group.frequency === 'weekly' ? 'week' : 'month'} <span>·</span> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</p></div><div className="circle-total"><small>RECORDED</small><b>{formatXof(group.totalXof)}</b></div><div className="circle-actions"><button onClick={onMembers}><Users size={15} /> Members</button><button onClick={onContribution}><Plus size={15} /> Record</button></div></article>
}

function Modal({ title, subtitle, close, children }: { title: string; subtitle: string; close: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}><section className="modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={close} aria-label="Close"><X size={18} /></button><div className="eyebrow">TONTINEKIT</div><h2>{title}</h2><p>{subtitle}</p>{children}</section></div>
}

function GroupForm({ submit, busy }: { submit: (data: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly' }) => Promise<void>; busy: boolean }) {
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [frequency, setFrequency] = useState<'weekly' | 'monthly'>('weekly')
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); void submit({ name, contributionXof: Number(amount), frequency }) }}><label>Circle name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Les Bâtisseuses" required minLength={2} maxLength={80} /></label><label>Contribution amount (XOF)<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="10,000" min="1" max="100000000" required /></label><label>Contribution schedule<select value={frequency} onChange={(e) => setFrequency(e.target.value as 'weekly' | 'monthly')}><option value="weekly">Every week</option><option value="monthly">Every month</option></select></label><button className="primary-button" disabled={busy}>{busy ? 'Creating…' : 'Create circle'} <ArrowRight size={16} /></button></form>
}
function MemberForm({ submit, busy }: { submit: (name: string) => void; busy: boolean }) {
  const [name, setName] = useState('')
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); submit(name) }}><label>Member name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aminata Fall" required minLength={2} maxLength={80} /></label><button className="primary-button" disabled={busy}>{busy ? 'Adding…' : 'Add member'} <ArrowRight size={16} /></button></form>
}
function ContributionForm({ group, submit, busy }: { group?: Circle; submit: (memberId: string, amount: number, note: string) => void; busy: boolean }) {
  const [memberId, setMemberId] = useState(group?.members[0]?.id ?? ''); const [amount, setAmount] = useState(String(group?.contributionXof ?? '')); const [note, setNote] = useState('')
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); submit(memberId, Number(amount), note) }}><label>Member<select value={memberId} onChange={(e) => setMemberId(e.target.value)} required><option value="" disabled>Select a member</option>{group?.members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>{!group?.members.length && <div className="form-hint">Add at least one member to this circle before recording a contribution.</div>}<label>Amount (XOF)<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min="1" max="100000000" required /></label><label>Note <span className="optional">Optional</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Week 1 contribution" maxLength={120} /></label><button className="primary-button" disabled={busy || !group?.members.length}>{busy ? 'Saving…' : 'Save contribution'} <ArrowRight size={16} /></button></form>
}

declare global { interface Window { LeatherProvider?: { request: (method: string, params?: Record<string, unknown>) => Promise<unknown> } } }
function firstName(name: string) { const first = name.split(/[\s@]/)[0]; return first ? first[0].toUpperCase() + first.slice(1) : 'there' }
function formatHeaderDate() { return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase() }
function formatXof(amount: number) { return `${new Intl.NumberFormat('fr-SN', { maximumFractionDigits: 0 }).format(amount)} XOF` }
function shortAddress(address: string) { return `${address.slice(0, 9)}…${address.slice(-7)}` }
function formatDate(value: string) { return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) }
function exportCsv(items: Array<Contribution & { groupName: string }>) { const rows = [['Member', 'Circle', 'Date', 'Amount (XOF)', 'Note'], ...items.map((item) => [item.memberName, item.groupName, item.createdAt, String(item.amountXof), item.note ?? ''])]; const escapeCell = (cell: string) => { const safe = /^[\s]*[=+\-@]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }; const blob = new Blob([rows.map((row) => row.map(escapeCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'tontinekit-contributions.csv'; link.click(); URL.revokeObjectURL(link.href) }
