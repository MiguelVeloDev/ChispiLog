const CACHE_NAME = 'frame-shell-v3'
const APP_BASE = new URL('./', self.registration.scope).href
const APP_SHELL = [APP_BASE]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('frame-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
  )
  self.clients.claim()
})

self.addEventListener('message', (event) => {
  const message = event.data
  if (message?.type !== 'PRECACHE_STATIC_ASSETS' || !Array.isArray(message.urls)) return
  const urls = message.urls.filter((url) => {
    if (typeof url !== 'string') return false
    try { return new URL(url, self.location.origin).origin === self.location.origin } catch { return false }
  })
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all(urls.map((url) => cache.add(url).catch(() => undefined)))))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put(APP_BASE, copy))
      return response
    }).catch(async () => (await caches.match(APP_BASE)) || Response.error()))
    return
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    }
    return response
  })))
})
