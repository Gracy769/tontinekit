import { auth } from './firebase'

export type Member = { id: string; displayName: string; contributionsTotal: number; joined?: boolean; signetAddress?: string | null; signetAddressConfirmedAt?: string | null }
export type Contribution = { id: string; memberId: string; memberName: string; amountXof: number; note: string | null; createdAt: string; cycleId?: string; confirmedAt?: string | null }
export type Circle = {
  id: string; name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number; createdAt: string
  memberCount: number; totalXof: number; members: Member[]; recentContributions: Contribution[]
}
export type CycleMember = { id: string; name: string; signetAddress?: string | null; signetAddressConfirmedAt?: string | null; signetWalletConfirmed?: boolean; status: 'paid' | 'partial' | 'awaiting-confirmation' | 'pending' | 'late'; contribution: (Contribution & { confirmedAt: string | null }) | null }
export type CycleEntry = Contribution & { memberId: string; confirmedAt: string | null }
export type SignetPayoutReceipt = { id: string; cycleId: string; payoutMemberId: string | null; recipientAddress: string; amountSats: number; txid: string; confirmed: boolean; verificationStatus: 'pending' | 'unconfirmed' | 'confirmed' | 'rejected'; blockHeight: number | null; verifiedAt: string | null; network: 'Signet'; explorerUrl: string }
export type CircleCycle = { id: string; dueAt: string; payoutAt: string; targetXof: number; contributionDueXof?: number; closedAt?: string | null; payoutMemberId?: string | null; payoutAmountXof?: number | null; closeNote?: string | null; signetReceipts?: SignetPayoutReceipt[]; memberOrder?: string[]; catchupPlans?: Array<{ memberId: string; plan: string; targetDate: string | null }>; members: CycleMember[]; entries?: CycleEntry[] }
export type MemberCircle = { id: string; name: string; memberId: string; memberName: string; signetAddress: string | null; signetAddressConfirmedAt: string | null; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number; members: Array<{ id: string; displayName: string }>; cycles: CircleCycle[]; contributions: Contribution[] }
export type Analytics = {
  monthly: Array<{ period: string; totalXof: number; recordCount: number }>
  circles: Array<{ id: string; name: string; totalXof: number; recordCount: number }>
  members: Array<{ id: string; name: string; circleName: string; totalXof: number }>
}
export type ReportContribution = Contribution & { circleName: string }
export type ContributionDispute = { id: string; contributionId: string; groupId: string; circleName: string; memberId: string; memberName: string; amountXof: number; contributionCreatedAt: string; explanation: string; status: 'open' | 'resolved' | 'dismissed'; organizerResponse: string | null; createdAt: string; updatedAt: string }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await auth?.currentUser?.getIdToken()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      signal: init.signal ?? controller.signal,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError' && !init.signal) throw new Error('This request is taking too long. Check your connection and try again.')
    if (error instanceof TypeError) throw new TypeError('The service could not be reached. Check your connection and retry; unsent contribution drafts stay on this device.')
    throw error
  } finally { clearTimeout(timeout) }
  const payload = await response.json().catch(() => ({})) as { error?: string } & T
  if ((payload as { duplicateWarning?: boolean }).duplicateWarning) throw new Error('duplicate warning: a matching record already exists.')
  if (!response.ok) throw new Error(payload.error ?? `Request failed (${response.status})`)
  return payload
}

export const api = {
  groups: () => request<{ groups: Circle[] }>('/groups'),
  createGroup: (body: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number }) => request<{ group: Circle }>('/groups', { method: 'POST', body: JSON.stringify(body) }),
  addMember: (groupId: string, displayName: string) => request<{ member: Member }>(`/groups/${groupId}/members`, { method: 'POST', body: JSON.stringify({ displayName }) }),
  addContribution: (groupId: string, body: { memberId: string; amountXof: number; note: string; cycleId?: string; clientRequestId?: string; allowDuplicate?: boolean }) => request<{ contribution: Contribution }>(`/groups/${groupId}/contributions`, { method: 'POST', body: JSON.stringify(body) }),
  cycles: (groupId: string) => request<{ group: Pick<Circle, 'id' | 'name' | 'contributionXof' | 'frequency' | 'dueDay'>; payoutCounts: Record<string, number>; cycles: CircleCycle[] }>(`/groups/${groupId}/cycles`),
  createInvite: (groupId: string, memberId: string) => request<{ token: string; expiresInDays: number }>(`/groups/${groupId}/members/${memberId}/invites`, { method: 'POST', body: '{}' }),
  invitation: (token: string) => request<{ invitation: { memberName: string; circleName: string; contributionXof: number; frequency: 'weekly' | 'monthly'; expiresAt: string } }>(`/invites/${encodeURIComponent(token)}`),
  acceptInvite: (token: string) => request<{ joined: boolean }>(`/invites/${encodeURIComponent(token)}/accept`, { method: 'POST', body: '{}' }),
  memberCircles: () => request<{ circles: MemberCircle[] }>('/member/circles'),
  setMemberSignetAddress: (groupId: string, address: string) => request<{ signetAddress: string; confirmedAt: string }>(`/member/circles/${groupId}/signet-address`, { method: 'PUT', body: JSON.stringify({ address }) }),
  confirmContribution: (contributionId: string) => request<{ confirmed: boolean }>(`/member/contributions/${contributionId}/confirm`, { method: 'POST', body: '{}' }),
  memberDisputes: () => request<{ disputes: ContributionDispute[] }>('/member/disputes'),
  openDispute: (contributionId: string, explanation: string) => request<{ dispute: ContributionDispute }>(`/member/contributions/${contributionId}/disputes`, { method: 'POST', body: JSON.stringify({ explanation }) }),
  disputes: () => request<{ disputes: ContributionDispute[] }>('/disputes'),
  updateDispute: (id: string, status: 'resolved' | 'dismissed', organizerResponse: string) => request<{ updated: boolean }>(`/disputes/${id}`, { method: 'PATCH', body: JSON.stringify({ status, organizerResponse }) }),
  correctContribution: (id: string, body: { amountXof: number; note: string; reason: string }) => request<{ corrected: boolean }>(`/contributions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  receipt: (id: string) => request<{ receipt: Contribution & { circleName: string; confirmedAt: string | null; confirmation: 'member-confirmed' | 'organizer-recorded'; history: Array<{ type: string; details: Record<string, unknown>; createdAt: string }> } }>(`/contributions/${id}/receipt`),
  audit: (groupId: string) => request<{ events: Array<{ id: string; contributionId: string | null; type: string; details: Record<string, unknown>; createdAt: string; memberName: string | null }> }>(`/groups/${groupId}/audit`),
  closeCycle: (groupId: string, cycleId: string, body: { payoutMemberId: string; payoutAmountXof: number; note: string }) => request<{ closed: boolean; recordedXof: number }>(`/groups/${groupId}/cycles/${cycleId}/close`, { method: 'POST', body: JSON.stringify(body) }),
  attachSignetReceipt: (groupId: string, cycleId: string, body: { payoutMemberId: string; recipientAddress: string; amountSats: number; txid: string }) => request<{ receipt: SignetPayoutReceipt; verificationMessage: string | null }>(`/groups/${groupId}/cycles/${cycleId}/signet-receipts`, { method: 'POST', body: JSON.stringify(body) }),
  verifySignetReceipt: (receiptId: string) => request<{ receipt: SignetPayoutReceipt; verificationMessage: string | null }>(`/signet-receipts/${receiptId}/verify`, { method: 'POST', body: '{}' }),
  verifySignetTransaction: (txid: string, recipient: string, amountSats: number) => request<{ txid: string; network: 'Signet'; confirmed: boolean; blockHeight: number | null; explorerUrl: string; verifiedAt: string }>(`/signet/transactions/${encodeURIComponent(txid)}?recipient=${encodeURIComponent(recipient)}&amountSats=${amountSats}`),
  catchupPlan: (groupId: string, cycleId: string, body: { memberId: string; plan: string; targetDate: string }) => request<{ id: string }>(`/groups/${groupId}/cycles/${cycleId}/catchup`, { method: 'POST', body: JSON.stringify(body) }),
  forecast: (groupId: string) => request<{ forecast: { cycleId: string; dueAt: string; expectedCompletionAt: string | null; likelyOnSchedule: boolean | null; averageDaysLate: number | null; sampleSize: number; confidence: 'moderate' | 'low' | 'insufficient' } }>(`/groups/${groupId}/forecast`),
  rules: (groupId: string) => request<{ versions: Array<{ id: string; contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number; payoutOrder: string[]; rules: string; createdAt: string }> }>(`/groups/${groupId}/rules`),
  updateRules: (groupId: string, body: { contributionXof: number; frequency: 'weekly' | 'monthly'; dueDay: number; rules: string }) => request<{ saved: boolean }>(`/groups/${groupId}/rules`, { method: 'PATCH', body: JSON.stringify(body) }),
  payoutOrder: (groupId: string, memberIds: string[], reason: string) => request<{ saved: boolean }>(`/groups/${groupId}/payout-order`, { method: 'PUT', body: JSON.stringify({ memberIds, reason }) }),
  importLedger: (groupId: string, rows: Array<{ memberName: string; amountXof: number; note: string; cycleId: string }>, commit: boolean, allowDuplicates = false) => request<{ preview?: boolean; validCount?: number; issues?: Array<{ index: number; issue: string }>; imported?: number }>(`/groups/${groupId}/import`, { method: 'POST', body: JSON.stringify({ rows, commit, allowDuplicates }) }),
  addEvidence: (id: string, body: { privateNote: string; imageData?: string; fileName?: string }) => request<{ evidence: Evidence }>(`/contributions/${id}/evidence`, { method: 'POST', body: JSON.stringify(body) }),
  evidence: (id: string) => request<{ evidence: Evidence[] }>(`/contributions/${id}/evidence`),
  analytics: () => request<Analytics>('/analytics'),
  contributionsReport: () => request<{ contributions: ReportContribution[]; hasMore: boolean }>('/reports/contributions'),
}
export type Evidence = { id: string; privateNote: string | null; contentType: string | null; fileName: string | null; imageData: string | null; sizeBytes: number; createdAt: string }
