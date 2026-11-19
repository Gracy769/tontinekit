import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowRight, Bell, Check, ChevronDown, CircleHelp, Clock3, Coins, Download, FileText, Fingerprint, LayoutDashboard, LogOut, Mail, Menu, Plus, Search, Settings2, ShieldCheck, Users, WalletCards, X } from 'lucide-react'
import type { Circle, Contribution } from '../lib/api'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { Brand } from '../components/Brand'
import { Link } from 'react-router-dom'
import './Interactions.css'

type WalletState = { address: string; network: 'signet' }
type PopoverName = 'search' | 'activity' | 'profile-top' | 'profile-sidebar' | null
type DashboardSection = 'overview' | 'circles' | 'activity' | 'wallet'

export function Dashboard() {
  const { user, signOutUser, updateDisplayName, resetPassword } = useAuth()
  const [groups, setGroups] = useState<Circle[]>([])
  const [wallet, setWallet] = useState<WalletState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showGroup, setShowGroup] = useState(false)
  const [showMember, setShowMember] = useState<string | null>(null)
  const [showContribution, setShowContribution] = useState<string | null>(null)
  const [showRotation, setShowRotation] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [walletBusy, setWalletBusy] = useState(false)
  const [popover, setPopover] = useState<PopoverName>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const [profileName, setProfileName] = useState(user?.displayName ?? '')
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileMessageIsError, setProfileMessageIsError] = useState(false)
  const [activeSection, setActiveSection] = useState<DashboardSection>('overview')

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

  const openProfile = () => { setProfileName(user?.displayName ?? ''); setProfileMessage(''); setProfileMessageIsError(false); setShowProfile(true); setPopover(null) }
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setProfileBusy(true); setProfileMessage(''); setProfileMessageIsError(false)
    try { await updateDisplayName(profileName); setProfileMessage('Your display name has been updated.') }
    catch (err) { setProfileMessage(err instanceof Error ? err.message : 'Could not update your profile.'); setProfileMessageIsError(true) }
    finally { setProfileBusy(false) }
  }
  const sendPasswordReset = async () => {
    if (!user?.email) { setProfileMessage('There is no email address on this account.'); setProfileMessageIsError(true); return }
    setProfileBusy(true); setProfileMessage(''); setProfileMessageIsError(false)
    try { await resetPassword(user.email); setProfileMessage(`Password reset instructions sent to ${user.email}.`) }
    catch (err) { setProfileMessage(err instanceof Error ? err.message : 'Could not send the reset email.'); setProfileMessageIsError(true) }
    finally { setProfileBusy(false) }
  }

  const scrollToSection = (section: DashboardSection) => {
    setActiveSection(section)
    setMobileNav(false)
    setPopover(null)
    document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.history.replaceState(null, '', `${window.location.pathname}#${section}`)
  }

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
      const signed = await provider.request('signMessage', { message, network: 'signet', paymentType: 'p2wpkh', type: 'bip322' }) as { result?: { signature?: string; address?: string; message?: string } }
      const signature = signed.result?.signature
      if (!signature) throw new Error('The wallet did not return a signature.')
      const signedAddress = signed.result?.address
      if (signedAddress && signedAddress.toLowerCase() !== address.toLowerCase()) throw new Error(`Leather signed ${shortAddress(signedAddress)}, but the challenge was for ${shortAddress(address)}. Select that Signet address in Leather and retry.`)
      if (signed.result?.message && signed.result.message !== message) throw new Error('Leather signed a different message. Please try again.')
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
        <button type="button" className={`side-link${activeSection === 'overview' ? ' active' : ''}`} onClick={() => scrollToSection('overview')}><LayoutDashboard size={18} />Overview</button>
        <button type="button" className={`side-link${activeSection === 'circles' ? ' active' : ''}`} onClick={() => scrollToSection('circles')}><Users size={18} />My circles</button>
        <button type="button" className={`side-link${activeSection === 'activity' ? ' active' : ''}`} onClick={() => scrollToSection('activity')}><Clock3 size={18} />Activity</button>
      </nav>
      <div className="side-separator" />
      <div className="workspace-label">ACCOUNT</div>
      <nav className="side-nav">
        <button type="button" className={`side-link${activeSection === 'wallet' ? ' active' : ''}`} onClick={() => scrollToSection('wallet')}><WalletCards size={18} />Bitcoin wallet <span className={`nav-dot${wallet ? ' connected' : ''}`} /></button>
        <button type="button" className="side-link" onClick={openProfile}><Settings2 size={18} />Account</button>
        <Link className="side-link" to="/help" onClick={() => setMobileNav(false)}><CircleHelp size={18} />Help center</Link>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><ShieldCheck size={16} /></div><strong>Your circle stays yours.</strong><span>Only your account can view records in this version.</span><Link to="/privacy">Security overview <ArrowRight size={13} /></Link></div>
        <div className="sidebar-profile-anchor" data-dashboard-popover>
          <button className="profile-row" onClick={() => setPopover(popover === 'profile-sidebar' ? null : 'profile-sidebar')} aria-expanded={popover === 'profile-sidebar'} aria-haspopup="menu"><div className="avatar">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</div><span className="profile-copy"><b>{user?.displayName || 'Member'}</b><small>{user?.email}</small></span><ChevronDown size={16} /></button>
          {popover === 'profile-sidebar' && <AccountMenu userName={user?.displayName || 'Member'} email={user?.email ?? ''} onEdit={openProfile} onReset={() => { setPopover(null); openProfile(); void sendPasswordReset() }} onSignOut={() => void signOutUser()} placement="sidebar" />}
        </div>
      </div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area" id="overview">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>Overview</b></div>
        <div className="top-actions">
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-icon" aria-label="Search circles and records" aria-expanded={popover === 'search'} onClick={() => setPopover(popover === 'search' ? null : 'search')}><Search size={18} /></button>
            {popover === 'search' && <div className="dashboard-popover search-popover"><label className="search-field"><Search size={15} /><input autoFocus value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search circles or members" aria-label="Search circles, members, and records" /><button onClick={() => { setSearchTerm(''); setPopover(null) }} aria-label="Close search"><X size={15} /></button></label><div className="popover-heading">{searchTerm.trim() ? 'MATCHING RECORDS' : 'YOUR CIRCLES'}</div>{searchResults.length ? <div className="search-results">{searchResults.map((result) => <button key={result.key} onClick={() => { setPopover(null); document.getElementById('circles')?.scrollIntoView({ behavior: 'smooth' }) }}><span><b>{result.title}</b><small>{result.detail}</small></span><ArrowRight size={14} /></button>)}</div> : <p className="popover-empty">{loading ? 'Loading your records…' : searchTerm.trim() ? 'No circles or records match that search.' : 'Create a circle to make it searchable here.'}</p>}</div>}
          </div>
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-icon notification" aria-label="Recent activity" aria-expanded={popover === 'activity'} onClick={() => setPopover(popover === 'activity' ? null : 'activity')}><Bell size={18} />{contributions.length > 0 && <i />}</button>
            {popover === 'activity' && <div className="dashboard-popover activity-popover"><div className="popover-title"><span>Recent activity</span><button onClick={() => setPopover(null)} aria-label="Close activity"><X size={15} /></button></div>{contributions.length ? <div className="notification-list">{contributions.slice(0, 4).map((item) => <div className="notification-row" key={item.id}><span className="notification-dot"><Coins size={14} /></span><span><b>{item.memberName} · {formatXof(item.amountXof)}</b><small>{item.groupName} · {formatDate(item.createdAt)}</small></span></div>)}</div> : <div className="popover-empty"><b>You’re all caught up.</b><span>Contribution entries you add will appear here.</span></div>}<button className="popover-footer-link" onClick={() => { setPopover(null); document.getElementById('activity')?.scrollIntoView({ behavior: 'smooth' }) }}>View contribution records <ArrowRight size={14} /></button></div>}
          </div>
          <div className="top-divider" />
          <div className="popover-anchor" data-dashboard-popover>
            <button className="top-user" onClick={() => setPopover(popover === 'profile-top' ? null : 'profile-top')} aria-label="Open profile menu" aria-expanded={popover === 'profile-top'} aria-haspopup="menu">{(user?.displayName ?? user?.email ?? 'M').slice(0, 1).toUpperCase()}</button>
            {popover === 'profile-top' && <AccountMenu userName={user?.displayName || 'Member'} email={user?.email ?? ''} onEdit={openProfile} onReset={() => { setPopover(null); openProfile(); void sendPasswordReset() }} onSignOut={() => void signOutUser()} placement="top" />}
          </div>
        </div>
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
            {loading ? <div className="loading-state">Loading your circles…</div> : groups.length ? <div className="circle-list">{groups.slice(0, 3).map((group) => <CircleRow key={group.id} group={group} onMembers={() => setShowMember(group.id)} onContribution={() => setShowContribution(group.id)} onRotation={() => setShowRotation(group.id)} />)}</div> : <div className="empty-state"><div className="empty-illustration"><div className="empty-circle"><Users size={25} /></div><span className="empty-spark">✳</span><span className="empty-line one" /><span className="empty-line two" /></div><strong>Your first circle starts here</strong><p>Create a group to organize contributions, keep clear records, and stay in sync.</p><button className="outline-button" onClick={() => setShowGroup(true)}><Plus size={16} /> Create a circle</button></div>}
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
    {showRotation && <Modal title="Payout rotation" subtitle="A planning view based on the member order in this circle." close={() => setShowRotation(null)}><RotationPlan group={groups.find((item) => item.id === showRotation)} /></Modal>}
    {showProfile && <Modal title="Profile and account" subtitle="Manage how your name appears in TontineKit." close={() => setShowProfile(false)}><form className="modal-form" onSubmit={(event) => void saveProfile(event)}><label>Display name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="Your name" minLength={2} maxLength={80} required /></label><label>Email address<input value={user?.email ?? ''} readOnly /></label>{profileMessage && <div className={`form-message ${profileMessageIsError ? 'error' : 'success'}`} role={profileMessageIsError ? 'alert' : 'status'}>{profileMessage}</div>}<button className="primary-button" disabled={profileBusy}>{profileBusy ? 'Saving…' : 'Save profile'} <ArrowRight size={16} /></button><button className="profile-reset-button" type="button" onClick={() => void sendPasswordReset()} disabled={profileBusy}>{profileBusy ? 'Please wait…' : 'Send password reset email'}</button></form></Modal>}
  </div>
}

function CircleRow({ group, onMembers, onContribution, onRotation }: { group: Circle; onMembers: () => void; onContribution: () => void; onRotation: () => void }) {
  const initials = group.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const cycleStart = new Date()
  if (group.frequency === 'monthly') { cycleStart.setDate(1); cycleStart.setHours(0, 0, 0, 0) }
  else { cycleStart.setDate(cycleStart.getDate() - ((cycleStart.getDay() + 6) % 7)); cycleStart.setHours(0, 0, 0, 0) }
  const recordedThisCycle = new Set(group.recentContributions.filter((item) => new Date(item.createdAt) >= cycleStart).map((item) => item.memberId)).size
  return <article className="circle-row"><div className="circle-mark">{initials || 'TC'}</div><div className="circle-main"><div className="circle-title-line"><h3>{group.name}</h3><span className="status-pill"><i />Active</span></div><p>{formatXof(group.contributionXof)} / {group.frequency === 'weekly' ? 'week' : 'month'} <span>·</span> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</p><small className="cycle-progress">This {group.frequency === 'weekly' ? 'week' : 'month'}: {recordedThisCycle} of {group.memberCount} contributions recorded</small></div><div className="circle-total"><small>RECORDED</small><b>{formatXof(group.totalXof)}</b></div><div className="circle-actions"><button onClick={onMembers}><Users size={15} /> Members</button><button onClick={onContribution}><Plus size={15} /> Record</button><button onClick={onRotation}><Clock3 size={15} /> Plan rotation</button></div></article>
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
