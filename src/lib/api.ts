import { auth } from './firebase'

export type Member = { id: string; displayName: string; contributionsTotal: number }
export type Contribution = { id: string; memberId: string; memberName: string; amountXof: number; note: string | null; createdAt: string }
export type Circle = {
  id: string; name: string; contributionXof: number; frequency: 'weekly' | 'monthly'; createdAt: string
  memberCount: number; totalXof: number; members: Member[]; recentContributions: Contribution[]
}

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
  wallet: () => request<{ wallet: { address: string; network: 'signet' } | null }>('/wallet'),
  walletChallenge: (address: string) => request<{ challengeId: string; message: string }>('/wallet/challenge', { method: 'POST', body: JSON.stringify({ address }) }),
  verifyWallet: (body: { challengeId: string; address: string; signature: string }) => request<{ address: string; network: 'signet' }>('/wallet/verify', { method: 'POST', body: JSON.stringify(body) }),
  unlinkWallet: () => request<{ wallet: null }>('/wallet', { method: 'DELETE' }),
}
