import type { Circle } from './api'
import { api } from './api'

export type ContributionDraft = { groupId: string; body: { memberId: string; amountXof: number; note: string; cycleId?: string; clientRequestId: string; allowDuplicate?: boolean }; createdAt: string }
const cacheKey = (uid: string) => `tontinekit.cache.${uid}`
const draftKey = (uid: string) => `tontinekit.drafts.${uid}`
const notify = () => window.dispatchEvent(new Event('tontinekit-offline-change'))
export function cacheCircles(uid: string, circles: Circle[]) { localStorage.setItem(cacheKey(uid), JSON.stringify(circles)) }
export function readCachedCircles(uid: string): Circle[] { try { return JSON.parse(localStorage.getItem(cacheKey(uid)) ?? '[]') as Circle[] } catch { return [] } }
export function readDrafts(uid: string): ContributionDraft[] { try { return JSON.parse(localStorage.getItem(draftKey(uid)) ?? '[]') as ContributionDraft[] } catch { return [] } }
function writeDrafts(uid: string, drafts: ContributionDraft[]) { localStorage.setItem(draftKey(uid), JSON.stringify(drafts)); notify() }
export function draftCount(uid: string) { return readDrafts(uid).length }
export function clearOfflineDrafts(uid: string) { localStorage.removeItem(draftKey(uid)); notify() }
export async function recordContribution(uid: string, groupId: string, body: ContributionDraft['body']) {
  const request = { ...body, clientRequestId: body.clientRequestId || crypto.randomUUID() }
  try { return { queued: false as const, contribution: (await api.addContribution(groupId, request)).contribution } }
  catch (error) {
    if (navigator.onLine && !(error instanceof TypeError)) throw error
    writeDrafts(uid, [...readDrafts(uid), { groupId, body: request, createdAt: new Date().toISOString() }])
    return { queued: true as const, contribution: null }
  }
}
export async function syncDrafts(uid: string) {
  if (!navigator.onLine) return 0
  const drafts = readDrafts(uid)
  let synced = 0
  const remaining: ContributionDraft[] = []
  for (const draft of drafts) {
    try { await api.addContribution(draft.groupId, draft.body); synced++ }
    catch { remaining.push(draft) }
  }
  if (remaining.length !== drafts.length) writeDrafts(uid, remaining)
  return synced
}
