import { auth } from './firebase'

export type Member = { id: string; displayName: string; contributionsTotal: number }
export type Contribution = { id: string; memberId: string; memberName: string; amountXof: number; note: string | null; createdAt: string }
export type Circle = {
  id: string; name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; createdAt: string
  memberCount: number; totalXof: number; members: Member[]; recentContributions: Contribution[]
}
export type Analytics = {
  monthly: Array<{ period: string; totalXof: number; recordCount: number }>
  circles: Array<{ id: string; name: string; totalXof: number; recordCount: number }>
  members: Array<{ id: string; name: string; circleName: string; totalXof: number }>
}
export type ReportContribution = Contribution & { circleName: string }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await auth?.currentUser?.getIdToken()
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const payload = await response.json().catch(() => ({})) as { error?: string } & T
  if (!response.ok) throw new Error(payload.error ?? `Request failed (${response.status})`)
  return payload
}

export const api = {
  groups: () => request<{ groups: Circle[] }>('/groups'),
  createGroup: (body: { name: string; contributionXof: number; frequency: 'weekly' | 'monthly' }) => request<{ group: Circle }>('/groups', { method: 'POST', body: JSON.stringify(body) }),
  addMember: (groupId: string, displayName: string) => request<{ member: Member }>(`/groups/${groupId}/members`, { method: 'POST', body: JSON.stringify({ displayName }) }),
  addContribution: (groupId: string, memberId: string, amountXof: number, note: string) => request<{ contribution: Contribution }>(`/groups/${groupId}/contributions`, { method: 'POST', body: JSON.stringify({ memberId, amountXof, note }) }),
  analytics: () => request<Analytics>('/analytics'),
  contributionsReport: () => request<{ contributions: ReportContribution[]; hasMore: boolean }>('/reports/contributions'),
}
