// The Pages build prepends the exact list of game URLs and a content hash.
const prefix = 'protein-cart:' + self.registration.scope + ':'
const cacheName = prefix + version
const files = new Set(paths.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...files].map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  // The README query bypasses older workers that only recognize the bare URL.
  const { scope } = self.registration
  const url = [scope, scope + '?play'].includes(event.request.url) ? new URL('index.html', scope).href : event.request.url
  if (event.request.method === 'GET' && files.has(url)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(url) || fetch(event.request)))
  }
})
