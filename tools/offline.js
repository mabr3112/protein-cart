// The Pages build prepends the exact list of game URLs and a content hash.
const { scope } = self.registration
const prefix = 'protein-cart:' + scope + ':'
const cacheName = prefix + version
// Fetch the same document the README links to, even if a CDN or browser
// still has an older copy of the directory index. Keep one offline copy.
const play = scope + '?play'
const index = new URL('index.html', scope).href
const canonical = url => url === scope || url === index ? play : url
const files = new Set(paths.map(path => canonical(new URL(path, scope).href)))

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
  const url = canonical(event.request.url)
  if (event.request.method === 'GET' && files.has(url)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(url) || fetch(url === play ? play : event.request)))
  }
})
