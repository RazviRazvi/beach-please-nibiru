/** Keeps a festival's map on the phone: its places and its 3D scene (about 3 MB). public/sw.js serves them without signal. */
export const MAP_CACHE = 'banda-map-v4' // the same name as in public/sw.js
const BASE = import.meta.env.BASE_URL
interface Manifest { ground: { near: Record<string, string>; far: string }; models: Record<string, string>; people?: { file: string } }

export async function sceneUrls(dir3d: string): Promise<string[]> {
  const m = (await fetch(`${BASE}${dir3d}/manifest.json`).then((r) => r.json()).catch(() => null)) as Manifest | null
  if (!m) return []
  return [
    `${BASE}${dir3d}/manifest.json`,
    ...[...Object.values(m.models), ...Object.values(m.ground.near), m.ground.far, m.people?.file ?? 'oameni.bin'].map((f) => `${BASE}${dir3d}/${f}`),
    ...['draco_decoder.wasm', 'draco_wasm_wrapper.js'].map((f) => `${BASE}map3d/draco/${f}`),
  ]
}
const saving = new Set<string>()
/** Quietly, once: the onboarding calls this when the wristband is in. */
export async function saveMap(festival: 'bp' | 'nb') {
  if (saving.has(festival) || !('caches' in window) || !location.protocol.startsWith('http')) return
  saving.add(festival)
  const x = festival === 'nb' ? '-nibiru' : ''
  const c = await caches.open(MAP_CACHE)
  const urls = [`${BASE}map/gps.json`, `${BASE}map${x}/poi.json`, ...(await sceneUrls(`map3d${x}`))]
  // the app's own page too: on a first launch it loaded before the service worker could keep it
  try { const pages = await caches.open('banda-app-v1'), here = location.origin + location.pathname; if (!(await pages.match(here))) await pages.add(here) } catch { /* next launch keeps it */ }
  for (const u of urls) {
    try { if (!(await c.match(u))) { const r = await fetch(u); if (r.ok) await c.put(u, r) } } catch { saving.delete(festival); return }
  }
}
