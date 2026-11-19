const CACHE = 'tontinekit-shell-v2'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg']
self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())))
self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  // Always ask the network for navigations so a deployed HTML shell cannot be
  // shadowed by an older cached document with stale bundle references.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-store' }).catch(async () => (await caches.match('/')) ?? Response.error()))
    return
  }
  const cacheable = url.pathname.startsWith('/assets/') || url.pathname === '/manifest.webmanifest' || url.pathname === '/favicon.svg'
  if (!cacheable) return
  event.respondWith(caches.match(request).then((cached) => {
    const refresh = fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') { const copy = response.clone(); void caches.open(CACHE).then((cache) => cache.put(request, copy)) }
      return response
    })
    if (cached) { void refresh.catch(() => {}); return cached }
    return refresh.catch(() => Response.error())
  }))
})
