/* EDNA PWA service worker.
 * Pages: network-first with cached shell fallback (offline support).
 * Static assets: edna.js is always network-first with cache fallback — security and
 * engine updates must reach every client immediately; the cache is only an offline
 * fallback and is refreshed in the background on every successful fetch.
 * Bump VERSION on every release so stale caches are dropped on activate.
 */
const VERSION = 'edna-v5-product'
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './edna.js',
  './llms.txt',
  './edna-manifest.json',
  './edna-test-vectors.json',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      // Refresh the precache so clients never keep an outdated engine after an update.
      .then(() => caches.open(VERSION))
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navigations: network-first, fall back to cached shell (offline support)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(VERSION).then((c) => c.put(request, copy))
          return res
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('./index.html')))
    )
    return
  }

  // The engine bundle is security-critical: never serve a cached copy without
  // revalidating against the network first. Cache is offline fallback only.
  if (url.pathname === '/edna.js' || url.pathname.endsWith('/edna.js')) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(VERSION).then((c) => c.put(request, copy))
          }
          return res
        })
        .catch(() => caches.match(request).then((r) => r || Response.error()))
    )
    return
  }

  // Other static assets: stale-while-revalidate — serve cache immediately but
  // always refresh it in the background so updates propagate within one visit.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(VERSION).then((c) => c.put(request, copy))
        }
        return res
      })
      return cached || network
    })
  )
})
