// The festival map (places, tiles, 3D scene): cache first, so it keeps working without signal.
// The app's own page: network first, the last good copy when there is no signal.
const CACHE = 'banda-map-v4', PAGES = 'banda-app-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => /^(bp-map|banda-)/.test(k) && k !== CACHE && k !== PAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(PAGES).then(async (c) => {
      const key = url.origin + url.pathname // ?app=nibiru is the same page
      try {
        const res = await fetch(req)
        if (res.ok) e.waitUntil(c.put(key, res.clone()))
        return res
      } catch { return (await c.match(key)) || Response.error() }
    }))
    return
  }
  if (!/\/map(3d)?(-nibiru)?\//.test(url.pathname)) return
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req)
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok) e.waitUntil(c.put(req, res.clone()))
    return res
  }))
})
