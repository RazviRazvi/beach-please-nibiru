import { createRoot, type Root } from 'react-dom/client'
import type { ComponentType } from 'react'
import { Toasts } from '../components/ui'

/**
 * The BANDA engine (parts/engine.js) mounts its Map screen through `window.V6_MAP.create(host, options)`.
 * Instead of the V9 canvas map, this adapter puts the app's own festival map (src/app/FestivalMap.tsx:
 * the 3D night map with search, filters, GPS and place sheets) into that host. Beach, Please! and NIBIRU each have
 * their own map (public/map + map3d, public/map-nibiru + map3d-nibiru); `festival` picks one.
 * The engine keeps one persistent host node and detaches it when another tab is open; the 3D loop
 * draws nothing while it is detached (FestivalMap3D checks `isConnected`).
 */
type Festival = 'bp' | 'nb'
interface CreateOptions { festival?: Festival }
const W = window as unknown as { BANDA?: { state?: { age?: string } } }
const isMinor = () => W.BANDA?.state?.age === 'minor'

let FestivalMap: ComponentType<{ embedded?: boolean; festival?: Festival; minor?: boolean }> | null = null
const loadMap = () => import('../app/FestivalMap').then((m) => { FestivalMap = m.default; return m.default })

function MapRoot({ festival, minor }: { festival: Festival; minor: boolean }) {
  const Map = FestivalMap
  return (
    // id="phone-root": the map's sheets portal into it (components/ui.tsx PhonePortal), so they stay inside the map
    <div id="phone-root" data-skin={festival === 'nb' ? 'nibiru' : 'bp'} className="crew-map absolute inset-0 overflow-hidden text-white">
      {/* key: switching festival mounts the other map (its own places, 3D scene and colours) */}
      {Map && <Map key={festival + minor} embedded festival={festival} minor={minor} />}
      <Toasts />
    </div>
  )
}

function create(host: HTMLElement, opts: CreateOptions = {}) {
  host.style.touchAction = 'none'
  host.style.userSelect = 'none'
  host.style.setProperty('-webkit-user-select', 'none')
  let festival: Festival = opts.festival === 'nb' ? 'nb' : 'bp'
  let root: Root | null = null
  let destroyed = false
  const paint = () => { if (root && !destroyed) root.render(<MapRoot festival={festival} minor={isMinor()} />) }
  const noop = () => undefined
  const api = {
    start() {
      if (destroyed) return
      if (!root) {
        root = createRoot(host)
        paint()
        if (!FestivalMap) loadMap().then(paint).catch(() => undefined)
      }
      else paint() // the age band may have changed while another tab was open
      // the host was just put back on screen: let the 3D map and the pins measure again
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    },
    stop: noop,
    resize() { window.dispatchEvent(new Event('resize')) },
    setFestival(f: Festival) { festival = f === 'nb' ? 'nb' : 'bp'; paint() },
    destroy() { destroyed = true; root?.unmount(); root = null },
    // the rest of the V9 map API: the app's map has its own controls for these
    setTheme: noop, setFilters: noop, setTilt: noop, select: noop, setRoute: noop, clearRoute: noop, showRoute: noop,
    setReports: noop, setGoing: noop, setMotion: noop, setLive: noop, reset: noop, focus: noop, locate: noop,
    zoomBy: noop, rotateBy: noop, state: () => ({ crewMap: true, festival }),
  }
  return api
}

;(window as unknown as { V6_MAP: unknown }).V6_MAP = { create, version: 'crew-3d' }
// warm the map module up while the user is on other screens
setTimeout(() => { loadMap().catch(() => undefined) }, 1500)
