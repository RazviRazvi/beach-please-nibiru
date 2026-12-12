import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Search, LocateFixed, Download, MapPin, X, Navigation2, Footprints, Plus, Minus } from 'lucide-react'
import { mapBus, meetups, type Meetup } from '../banda/mapBus'
import { MAP_CACHE, sceneUrls } from '../lib/mapOffline'
import FestivalMap3D, { detectTier, type Map3DHandle } from './FestivalMap3D'
import { Capacitor } from '@capacitor/core'
import { LOGO_KINDS, badgeHtml, colorOf, iconOf, meetPinHtml, type MeetPin } from './mapBadges'
import { useT } from '../lib/i18n'
import { gpsToMapM, gpsToPx, headingOnMap, mapMToPx, type GpsCalibration } from '../lib/festivalGps'
import { cx, Sheet, toast } from '../components/ui'
import {
  CATS, badgeText, brandColors, describe, findPlace, forMinors, kindLabel, minorWords, nearby, services, stageIdOf, title, toPois, walkFrom, type CatId, type MapData, type Poi,
} from '../data/festivalMap'

const BASE = import.meta.env.BASE_URL
export type Festival = 'bp' | 'nb'
/** Where each festival's map lives: 2.5D tiles + places, and the 3D scene. GPS calibration is shared (same venue). */
const DIRS: Record<Festival, { map: string; map3d: string }> = { bp: { map: 'map', map3d: 'map3d' }, nb: { map: 'map-nibiru', map3d: 'map3d-nibiru' } }
function tileUrls(d: MapData, variant: string, maxZ: number, dir = 'map') {
  const out: string[] = []
  for (let z = 0; z <= maxZ; z++) {
    const s = 2 ** (d.image.maxZoom - z)
    const nx = Math.ceil(d.image.width / s / d.image.tile), ny = Math.ceil(d.image.height / s / d.image.tile)
    for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) out.push(`${BASE}${dir}/${variant}/${z}/${x}/${y}.webp`)
  }
  return out
}
async function cacheAll(urls: string[], onProgress?: (done: number) => void) {
  if (!('caches' in window)) return 0
  const c = await caches.open(MAP_CACHE)
  let done = 0, i = 0
  const worker = async () => {
    while (i < urls.length) {
      const u = urls[i++]
      try {
        if (!(await c.match(u))) {
          const r = await fetch(u)
          if (r.ok) await c.put(u, r)
        }
      } catch { /* offline: keep going */ }
      onProgress?.(++done)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  return done
}

/** `embedded`: mounted inside the BANDA app's Map screen (src/banda/mapAdapter.tsx), which owns the status bar and the dock. */
export default function FestivalMap({ embedded = false, festival = 'bp', minor = false }: { embedded?: boolean; festival?: Festival; minor?: boolean } = {}) {
  const dirs = DIRS[festival]
  const t = useT()
  const lang = (t.lang === 'ro' ? 'ro' : 'en') as 'en' | 'ro'
  const el = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.TileLayer | null>(null)
  const markers = useRef<Map<string, L.Marker>>(new Map())
  const [tick, setTick] = useState(0)
  const coverZ = useRef(0)
  const [data, setData] = useState<MapData | null>(null)
  const [sel, setSel] = useState<Poi | null>(null)
  const [cats, setCats] = useState<Set<CatId>>(new Set())
  const [q, setQ] = useState('')
  // night only; full 3D (free camera) wherever WebGL exists, the night 2.5D map is the fallback
  const night = true
  const [mode, setMode] = useState<'3d' | '2d'>(() => (detectTier() ? '3d' : '2d'))
  const map3d = useRef<Map3DHandle>(null)
  const [camHeading, setCamHeading] = useState(180)
  const [zoom, setZoom] = useState(0)
  const [cal, setCal] = useState<GpsCalibration | null>(null)
  const [me, setMe] = useState<{ px: [number, number]; m: [number, number]; acc: number; heading: number | null; demo?: boolean } | null>(null)
  const [way, setWay] = useState<Poi | null>(null)
  const [follow, setFollow] = useState(false)
  const watchId = useRef<number | null>(null)
  const meLayer = useRef<{ dot: L.Marker; ring: L.Circle } | null>(null)
  const suppressClick2d = useRef<() => boolean>(() => false)
  const [dl, setDl] = useState<{ open: boolean; done: number; total: number; running: boolean }>({ open: false, done: 0, total: 0, running: false })

  useEffect(() => {
    fetch(`${BASE}map/gps.json`).then((r) => r.json()).then(setCal).catch(() => {})
    fetch(`${BASE}${dirs.map}/poi.json`).then((r) => r.json()).then(setData).catch(() => toast(t('Map data unavailable', 'Datele hărții nu sunt disponibile'), 'warn'))
  }, [])
  // the official places, plus the services the app links to; an Under 18 band gets the list without bars and adult brands
  const pois = useMemo(() => {
    if (!data || !cal) return []
    const points = [...data.points, ...services(festival, (m) => mapMToPx(cal, m))]
    return toPois({ ...data, points: minor ? points.filter(forMinors).map(minorWords) : points })
  }, [data, cal, festival, minor])

  // the meeting points agreed in the chats (parts/meetup-beacon.js); two at the same place stand side by side
  const [meetList, setMeetList] = useState<Meetup[]>(() => (embedded ? meetups.list() : []))
  useEffect(() => { if (!embedded) return; const read = () => setMeetList(meetups.list()); read(); return meetups.on(read) }, [embedded])
  const meets = useMemo(() => {
    if (!cal || !pois.length) return []
    const at = new Map<string, number>()
    return meetList.flatMap((b): (Meetup & MeetPin & { spot: Poi })[] => {
      const spot = findPlace(b.marker, pois, festival) ?? pois.find((p) => p.facility === 'info') ?? null
      if (!spot) return []
      const n = at.get(spot.id) ?? 0; at.set(spot.id, n + 1)
      const m: [number, number] = [spot.m[0] + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 20, spot.m[1] + 9]
      return [{ ...b, spot, m, px: mapMToPx(cal, m), label: `${t('Meeting', 'Întâlnire')} ${b.who}, ${b.place} ${b.time}` }]
    })
  }, [meetList, cal, pois, festival, lang])
  const [meetId, setMeetId] = useState<string | null>(null)
  const meet = meets.find((b) => b.id === meetId) ?? null

  // create the map once data is here
  useEffect(() => {
    if (!data || !pois.length || !el.current || mapRef.current || mode !== '2d') return
    const container = el.current
    container.style.touchAction = 'none'
    container.style.userSelect = 'none'
    container.style.setProperty('-webkit-user-select', 'none')
    const nz = data.image.maxZoom
    const lowMem = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4) <= 2
    const map = L.map(container, {
      crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: 0, zoomDelta: 0.5,
      touchZoom: false, tapHold: false, doubleClickZoom: true,
      maxZoom: lowMem ? nz : nz + 1, minZoom: -3, bounceAtZoomLimits: false, maxBoundsViscosity: 0.9,
      inertiaDeceleration: 5000, inertiaMaxSpeed: 900,
    })
    // Match Leaflet drag slop to our 8px tap-vs-drag threshold so clean taps over pins always open details
    const dragInternal = map.dragging as unknown as { _draggable?: { options: { clickTolerance: number } } }
    if (dragInternal?._draggable?.options) dragInternal._draggable.options.clickTolerance = 8

    // pan only around the festival (+ surroundings): the far corners of the oblique render are empty
    const xs = data.outline.map((q) => q[0]), ys = data.outline.map((q) => q[1])
    const padX = (Math.max(...xs) - Math.min(...xs)) * 0.12, padY = (Math.max(...ys) - Math.min(...ys)) * 0.22
    const bx0 = Math.max(0, Math.min(...xs) - padX), bx1 = Math.min(data.image.width, Math.max(...xs) + padX)
    const by0 = Math.max(0, Math.min(...ys) - padY * 1.6), by1 = Math.min(data.image.height, Math.max(...ys) + padY)
    const bounds = L.latLngBounds(map.unproject([bx0, by1], nz), map.unproject([bx1, by0], nz))
    // phones are tall and the map is wide: start with the map filling the screen, centred on the site
    const cover = map.getBoundsZoom(bounds, true)
    map.setMinZoom(Math.min(cover - 0.75, map.getBoundsZoom(bounds, false)))
    map.setMaxBounds(bounds)
    // start close to the action: between the two big stages and the central plaza
    const A = data.points.find((q) => q.kind === 'stage' && q.marker === (festival === 'nb' ? 'B' : 'A')), C = data.points.find((q) => q.kind === 'stage' && q.marker === 'C')
    const start = A && C ? [(A.px[0] + C.px[0]) / 2, (A.px[1] + C.px[1]) / 2 + data.image.height * 0.12] : [data.image.width * 0.5, data.image.height * 0.5]
    map.setView(map.unproject(start as [number, number], nz), cover + 0.6, { animate: false })
    coverZ.current = cover

    // Unified 2D touch/pinch/pan + tap-vs-drag guard (never blocks swipes/pinches starting on markers!)
    const DRAG_THRESHOLD = 8
    const CLICK_SUPPRESS_MS = 450
    const g2 = {
      active: false,
      startX: 0,
      startY: 0,
      startTime: 0,
      startedOnPin: false,
      maxMove: 0,
      maxPointers: 0,
      didDragOrPinch: false,
      suppressClickUntil: 0,
    }
    const isSuppressed = () => g2.didDragOrPinch || performance.now() < g2.suppressClickUntil
    suppressClick2d.current = isSuppressed

    let pinching = false
    let pinchRaf = 0
    let pinchPairKey = ''
    let pinchStartDist = 0
    let pinchStartZoom = 0
    let pinchAnchorLatLng: L.LatLng | null = null
    let pendingPinch: { center: L.LatLng; zoom: number } | null = null
    let postPinchPan = false
    const panAnchor = { x: 0, y: 0 }
    const lastTap2d = { time: 0, x: 0, y: 0 }

    let usingTouch = 'ontouchstart' in window
    const activeTouchIds = new Set<number>()
    const activePointers = new Map<number, { x: number; y: number; type: string }>()

    const getActiveTouches = (e: TouchEvent): Touch[] => {
      const liveIds = new Set<number>()
      for (let i = 0; i < e.touches.length; i++) liveIds.add(e.touches[i].identifier)
      for (const id of activeTouchIds) {
        if (!liveIds.has(id)) activeTouchIds.delete(id)
      }
      const list: Touch[] = []
      for (let i = 0; i < e.touches.length; i++) {
        const touch = e.touches[i]
        if (activeTouchIds.has(touch.identifier)) list.push(touch)
      }
      return list
    }

    const markGestureMoved = () => {
      g2.didDragOrPinch = true
      g2.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
    }
    const beginGesture = (x: number, y: number, targetEl: EventTarget | null) => {
      g2.active = true
      g2.startX = x
      g2.startY = y
      g2.startTime = performance.now()
      g2.startedOnPin = targetEl instanceof Element && !!targetEl.closest('.bpm, .meetpin, .leaflet-marker-icon')
      g2.maxMove = 0
      g2.maxPointers = 1
      g2.didDragOrPinch = false
      g2.suppressClickUntil = 0
      postPinchPan = false
    }
    const startPinch = (id1: number, x1: number, y1: number, id2: number, x2: number, y2: number) => {
      const dist = Math.hypot(x2 - x1, y2 - y1)
      if (dist < 6) return
      map.stop()
      setFollow(false)
      pinching = true
      postPinchPan = false
      g2.maxPointers = Math.max(g2.maxPointers, 2)
      markGestureMoved()
      pinchPairKey = id1 < id2 ? `${id1}:${id2}` : `${id2}:${id1}`
      pinchStartDist = dist
      pinchStartZoom = map.getZoom()
      const rect = container.getBoundingClientRect()
      const midX = (x1 + x2) * 0.5 - rect.left
      const midY = (y1 + y2) * 0.5 - rect.top
      pinchAnchorLatLng = map.containerPointToLatLng(L.point(midX, midY))
    }
    const flushPinch = () => {
      pinchRaf = 0
      if (!pendingPinch) return
      const { center, zoom: nextZ } = pendingPinch
      pendingPinch = null
      map.setView(center, nextZ, { animate: false })
    }
    const movePinch = (id1: number, x1: number, y1: number, id2: number, x2: number, y2: number) => {
      const key = id1 < id2 ? `${id1}:${id2}` : `${id2}:${id1}`
      const currDist = Math.hypot(x2 - x1, y2 - y1)
      if (!pinching || pinchPairKey !== key || !pinchAnchorLatLng || pinchStartDist < 6) {
        startPinch(id1, x1, y1, id2, x2, y2)
        return
      }
      if (currDist < 6) return
      markGestureMoved()
      const scale = currDist / pinchStartDist
      const nextZoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), pinchStartZoom + Math.log2(scale)))
      const rect = container.getBoundingClientRect()
      const midPt = L.point((x1 + x2) * 0.5 - rect.left, (y1 + y2) * 0.5 - rect.top)
      const delta = midPt.subtract(map.getSize().divideBy(2))
      const newCenter = map.unproject(map.project(pinchAnchorLatLng, nextZoom).subtract(delta), nextZoom)
      pendingPinch = { center: newCenter, zoom: nextZoom }
      if (!pinchRaf) pinchRaf = requestAnimationFrame(flushPinch)
    }
    const stopPinch = (handoffX?: number, handoffY?: number) => {
      if (pinchRaf) { cancelAnimationFrame(pinchRaf); pinchRaf = 0 }
      if (pendingPinch) { map.setView(pendingPinch.center, pendingPinch.zoom, { animate: false }); pendingPinch = null }
      if (pinching) {
        pinching = false
        pinchAnchorLatLng = null
        setZoom(map.getZoom())
      }
      if (handoffX !== undefined && handoffY !== undefined) {
        // Smooth 2 -> 1 finger handoff: reset remaining finger anchor so the map NEVER jumps!
        postPinchPan = true
        panAnchor.x = handoffX
        panAnchor.y = handoffY
      } else {
        postPinchPan = false
      }
    }
    const endGesture = (allowDoubleTap: boolean) => {
      const wasActive = g2.active
      stopPinch()
      g2.active = false
      if (!wasActive) return
      if (g2.didDragOrPinch) {
        g2.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
        lastTap2d.time = 0
      } else if (allowDoubleTap && g2.maxPointers === 1 && !g2.startedOnPin) {
        const now = performance.now()
        const dtTap = now - lastTap2d.time
        const dTap = Math.hypot(g2.startX - lastTap2d.x, g2.startY - lastTap2d.y)
        if (dtTap > 40 && dtTap < 300 && dTap < 28) {
          lastTap2d.time = 0
          const rect = container.getBoundingClientRect()
          const pt = L.point(g2.startX - rect.left, g2.startY - rect.top)
          map.setZoomAround(pt, Math.min(map.getMaxZoom(), map.getZoom() + 1), { animate: true })
        } else {
          lastTap2d.time = now
          lastTap2d.x = g2.startX
          lastTap2d.y = g2.startY
        }
      }
    }
    const resetAll2d = () => {
      activeTouchIds.clear()
      activePointers.clear()
      stopPinch()
      if (g2.active && g2.didDragOrPinch) g2.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
      g2.active = false
    }

    const onTouchStart = (e: TouchEvent) => {
      usingTouch = true
      for (const [id, rec] of activePointers) {
        if (rec.type === 'touch') activePointers.delete(id)
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouchIds.add(e.changedTouches[i].identifier)
      }
      const touches = getActiveTouches(e)
      if (touches.length === 0) return
      if (touches.length === 1) {
        beginGesture(touches[0].clientX, touches[0].clientY, e.target)
      } else {
        if (e.cancelable) e.preventDefault()
        if (!g2.active) beginGesture((touches[0].clientX + touches[1].clientX) * 0.5, (touches[0].clientY + touches[1].clientY) * 0.5, e.target)
        startPinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      if (activeTouchIds.size === 0) return
      const touches = getActiveTouches(e)
      if (touches.length === 0) { endGesture(false); return }
      if (touches.length >= 2) {
        if (e.cancelable) e.preventDefault()
        movePinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
        return
      }
      const touch = touches[0]
      const moved = Math.hypot(touch.clientX - g2.startX, touch.clientY - g2.startY)
      if (moved > g2.maxMove) g2.maxMove = moved
      const elapsed = performance.now() - g2.startTime
      if (!g2.didDragOrPinch && (g2.maxMove > DRAG_THRESHOLD || (elapsed > 500 && g2.maxMove > 3))) {
        markGestureMoved()
      }
      if (postPinchPan) {
        if (e.cancelable) e.preventDefault()
        const dx = panAnchor.x - touch.clientX
        const dy = panAnchor.y - touch.clientY
        if (dx !== 0 || dy !== 0) {
          map.panBy([dx, dy], { animate: false })
          panAnchor.x = touch.clientX
          panAnchor.y = touch.clientY
        }
      } else if (g2.didDragOrPinch && e.cancelable) {
        e.preventDefault()
      }
    }
    const onTouchEndOrCancel = (e: TouchEvent) => {
      if (activeTouchIds.size === 0) return
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouchIds.delete(e.changedTouches[i].identifier)
      }
      const touches = getActiveTouches(e)
      if (touches.length === 0) {
        endGesture(e.type === 'touchend')
      } else if (touches.length === 1) {
        stopPinch(touches[0].clientX, touches[0].clientY)
        if (g2.didDragOrPinch) markGestureMoved()
      } else {
        startPinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
      }
    }
    const onSafariGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault()
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType })
      if (activePointers.size === 1) {
        beginGesture(e.clientX, e.clientY, e.target)
      } else if (activePointers.size >= 2) {
        const entries = Array.from(activePointers.entries())
        startPinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      const rec = activePointers.get(e.pointerId)
      if (!rec) return
      rec.x = e.clientX
      rec.y = e.clientY
      if (activePointers.size >= 2) {
        const entries = Array.from(activePointers.entries())
        movePinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
        return
      }
      const moved = Math.hypot(rec.x - g2.startX, rec.y - g2.startY)
      if (moved > g2.maxMove) g2.maxMove = moved
      const elapsed = performance.now() - g2.startTime
      if (!g2.didDragOrPinch && (g2.maxMove > DRAG_THRESHOLD || (elapsed > 500 && g2.maxMove > 3))) {
        markGestureMoved()
      }
      if (postPinchPan) {
        const dx = panAnchor.x - rec.x
        const dy = panAnchor.y - rec.y
        if (dx !== 0 || dy !== 0) {
          map.panBy([dx, dy], { animate: false })
          panAnchor.x = rec.x
          panAnchor.y = rec.y
        }
      }
    }
    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      if (!activePointers.has(e.pointerId)) return
      activePointers.delete(e.pointerId)
      if (activePointers.size === 0) {
        endGesture(e.type === 'pointerup' && e.pointerType !== 'mouse')
      } else if (activePointers.size === 1) {
        const [only] = activePointers.values()
        stopPinch(only.x, only.y)
        if (g2.didDragOrPinch) markGestureMoved()
      } else {
        const entries = Array.from(activePointers.entries())
        startPinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
      }
    }
    const onClickCapture = (ev: MouseEvent) => {
      if (isSuppressed()) {
        ev.preventDefault()
        ev.stopPropagation()
      }
    }
    const onVisibilityChange = () => { if (document.hidden) resetAll2d() }

    container.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEndOrCancel, { passive: false })
    window.addEventListener('touchcancel', onTouchEndOrCancel, { passive: false })
    container.addEventListener('gesturestart', onSafariGesture, { passive: false })
    container.addEventListener('gesturechange', onSafariGesture, { passive: false })
    container.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUpOrCancel)
    window.addEventListener('pointercancel', onPointerUpOrCancel)
    container.addEventListener('lostpointercapture', resetAll2d)
    container.addEventListener('click', onClickCapture, true)
    window.addEventListener('blur', resetAll2d)
    document.addEventListener('visibilitychange', onVisibilityChange)

    for (const p of pois) {
      // every place is a small dot; it opens into its logo only where you are looking / walking
      const icon = L.divIcon({
        className: cx('bpm', `t${p.tier}`, LOGO_KINDS.has(p.kind) && 'logo'),
        html: `<i class="bpm-dot" style="background:${colorOf(p)}"></i><div class="bpm-full">${badgeHtml(p, lang)}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
      const m = L.marker(map.unproject(p.px, nz), { icon, riseOnHover: true, keyboard: false })
      m.on('click', () => { if (!isSuppressed()) setSel(p) })
      markers.current.set(p.id, m)
    }
    for (const m of markers.current.values()) m.addTo(map)
    let raf = 0
    map.on('move', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setTick((n) => n + 1)) })
    map.on('zoomend', () => { if (!pinching) setZoom(map.getZoom()) })
    map.on('dragstart', () => { setFollow(false); markGestureMoved() })
    setZoom(map.getZoom())
    mapRef.current = map
    // first paint offline-ready: overview levels of the current look
    cacheAll(tileUrls(data, 'night', 2, dirs.map))
    return () => {
      cancelAnimationFrame(raf)
      if (pinchRaf) cancelAnimationFrame(pinchRaf)
      container.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEndOrCancel)
      window.removeEventListener('touchcancel', onTouchEndOrCancel)
      container.removeEventListener('gesturestart', onSafariGesture)
      container.removeEventListener('gesturechange', onSafariGesture)
      container.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUpOrCancel)
      window.removeEventListener('pointercancel', onPointerUpOrCancel)
      container.removeEventListener('lostpointercapture', resetAll2d)
      container.removeEventListener('click', onClickCapture, true)
      window.removeEventListener('blur', resetAll2d)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      suppressClick2d.current = () => false
      map.remove(); mapRef.current = null; markers.current.clear()
    }
  }, [data, pois, mode])

  // tiles (night)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !data) return
    layerRef.current?.remove()
    const nz = data.image.maxZoom
    const bounds = L.latLngBounds(map.unproject([0, data.image.height], nz), map.unproject([data.image.width, 0], nz))
    layerRef.current = L.tileLayer(`${BASE}${dirs.map}/${night ? 'night' : 'day'}/{z}/{x}/{y}.webp`, {
      tileSize: data.image.tile, maxNativeZoom: nz, minNativeZoom: 0, bounds, noWrap: true, keepBuffer: 2,
      updateWhenZooming: false, className: 'bpm-tiles',
    }).addTo(map)
  }, [night, data, mapRef.current])

  // Focus lens: every place is a small dot; full logos only near where you look (screen centre) or,
  // with GPS + compass, in the direction you are walking. Few, non-overlapping, so the map stays visible.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !data) return
    const nz = data.image.maxZoom
    const size = map.getSize()
    let fx = size.x / 2, fy = size.y * 0.55
    if (me && follow && me.heading != null && cal) {
      const h = (me.heading * Math.PI) / 180
      const ahead = mapMToPx(cal, [me.m[0] + Math.sin(h) * 60, me.m[1] + Math.cos(h) * 60])
      const pt = map.latLngToContainerPoint(map.unproject(ahead, nz)); fx = pt.x; fy = pt.y
    }
    const rel = zoom - coverZ.current
    const R = Math.min(size.x, size.y) * (rel >= 2 ? 0.45 : rel >= 1 ? 0.38 : 0.3)
    const maxFull = rel >= 2 ? 16 : rel >= 1 ? 12 : 8
    const placed: [number, number][] = []
    const scored = pois.map((p) => {
      const pt = map.latLngToContainerPoint(map.unproject(p.px, nz))
      return { p, x: pt.x, y: pt.y, d: Math.hypot(pt.x - fx, pt.y - fy) }
    }).sort((a, b) => a.p.tier - b.p.tier || a.d - b.d)
    let full = 0
    for (const { p, x, y, d } of scored) {
      const e = markers.current.get(p.id)?.getElement()
      if (!e) continue
      const inCat = cats.size ? cats.has(p.cat) : true
      e.style.display = inCat ? '' : 'none'
      if (!inCat) continue
      const onScreen = x > -40 && y > -40 && x < size.x + 40 && y < size.y + 40
      const wantFull = onScreen && full < maxFull && d < R * (p.tier === 1 ? 1.6 : 1) && (p.tier === 1 || rel >= 0.25 || cats.size > 0)
      const free = !placed.some(([px, py]) => Math.abs(px - x) < 46 && Math.abs(py - y) < 34)
      const isFull = wantFull && free
      if (isFull) { placed.push([x, y]); full++ }
      e.classList.toggle('full', isFull)
      e.classList.toggle('with-lbl', isFull && (p.tier === 1 ? rel >= 0.75 : rel >= 2) && d < R * 0.6)
    }
  }, [zoom, tick, cats, pois, me, follow, cal])

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    return pois.filter((p) => title(p, lang).toLowerCase().includes(s) || p.name.toLowerCase().includes(s) || kindLabel(p, lang).toLowerCase().includes(s)).slice(0, 8)
  }, [q, pois, lang])

  // ---------------------------------------------------------------- "where am I"
  const onFix = (lat: number, lon: number, acc: number, heading: number | null) => {
    if (!cal || !data) return
    const m = gpsToMapM(cal, lat, lon)
    const px = mapMToPx(cal, m)
    const inside = px[0] > -400 && px[1] > -400 && px[0] < data.image.width + 400 && px[1] < data.image.height + 400
    if (!inside) {
      stopGps()
      standIn(Math.round(Math.hypot(m[0], m[1]) / 1000))
      return
    }
    setMe({ px, m, acc, heading: heading != null && !Number.isNaN(heading) ? headingOnMap(cal, heading) : null })
  }
  // away from the festival (or with no location) the dot stands at the entrance, and says so
  const standIn = (km?: number) => {
    const door = pois.find((p) => p.facility === 'entrance')
    if (!door) return
    setMe({ px: door.px, m: door.m, acc: 10, heading: null, demo: true }); setFollow(true)
    toast(km ? t(`You’re ${km} km away, so the demo puts you at the entrance`, `Ești la ${km} km, așa că demo-ul te pune la intrare`) : t('No location, so the demo puts you at the entrance', 'Fără locație, demo-ul te pune la intrare'))
  }
  const compass = useRef<number | null>(null)
  const startCompass = () => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    const listen = () => {
      const on = (e: DeviceOrientationEvent) => {
        const ios = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading
        const deg = ios ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null)
        if (deg != null) compass.current = deg
      }
      window.addEventListener('deviceorientationabsolute' as 'deviceorientation', on)
      window.addEventListener('deviceorientation', on)
    }
    if (D?.requestPermission) D.requestPermission().then((r) => r === 'granted' && listen()).catch(() => {})
    else listen()
  }
  // the compass turns your direction cone even when you stand still
  useEffect(() => {
    if (!cal) return
    const id = window.setInterval(() => {
      if (compass.current == null) return
      setMe((m) => (m ? { ...m, heading: headingOnMap(cal, compass.current!) } : m))
    }, 250)
    return () => clearInterval(id)
  }, [cal])
  const stopGps = () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
  }
  const locate = () => {
    if (me && mode === '3d') { map3d.current?.flyToMe(); setFollow(true); return }
    if (me && mapRef.current && data) {
      setFollow((f) => !f)
      mapRef.current.flyTo(mapRef.current.unproject(me.px, data.image.maxZoom), Math.max(mapRef.current.getZoom(), data.image.maxZoom - 0.5), { duration: 0.7 })
      return
    }
    // demo: #/app/map?gps=43.9640,28.6430 pins a position without real GPS
    const demo = new URLSearchParams(location.hash.split('?')[1] ?? '').get('gps')
    if (demo) {
      const [la, lo] = demo.split(',').map(Number)
      onFix(la, lo, 8, null); setFollow(true)
      return
    }
    startCompass()
    if (!('geolocation' in navigator)) return standIn()
    stopGps()
    watchId.current = navigator.geolocation.watchPosition(
      (p) => onFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.coords.heading),
      () => { stopGps(); standIn() },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 },
    )
    setFollow(true)
  }
  useEffect(() => () => stopGps(), [])
  // 3D: fly to you as soon as the first position arrives
  const hasMe = !!me
  useEffect(() => { if (mode === '3d' && hasMe && follow) map3d.current?.flyToMe() }, [mode, hasMe, follow])

  // draw / move the "you are here" dot
  useEffect(() => {
    const map = mapRef.current
    if (!map || !data) return
    if (!me) { meLayer.current?.dot.remove(); meLayer.current?.ring.remove(); meLayer.current = null; return }
    const nz = data.image.maxZoom
    const ll = map.unproject(me.px, nz)
    const radius = me.acc / data.image.metresPerPx / 2 ** nz
    let coneDeg: number | null = null
    if (me.heading != null && cal) {
      const h = (me.heading * Math.PI) / 180
      const a2 = mapMToPx(cal, [me.m[0] + Math.sin(h) * 10, me.m[1] + Math.cos(h) * 10])
      coneDeg = (Math.atan2(a2[0] - me.px[0], -(a2[1] - me.px[1])) * 180) / Math.PI
    }
    const html = `<div class="bpm-me">${coneDeg != null ? `<i class="cone" style="transform:rotate(${coneDeg}deg)"></i>` : ''}<b></b></div>`
    if (!meLayer.current) {
      const ring = L.circle(ll, { radius, stroke: true, weight: 1, color: '#00FF00', fillColor: '#00FF00', fillOpacity: 0.12, interactive: false }).addTo(map)
      const dot = L.marker(ll, { icon: L.divIcon({ className: 'bpm-me-wrap', html, iconSize: [60, 60], iconAnchor: [30, 30] }), interactive: false, zIndexOffset: 1000 }).addTo(map)
      meLayer.current = { dot, ring }
    } else {
      meLayer.current.ring.setLatLng(ll).setRadius(radius)
      meLayer.current.dot.setLatLng(ll).setIcon(L.divIcon({ className: 'bpm-me-wrap', html, iconSize: [60, 60], iconAnchor: [30, 30] }))
    }
    if (follow) map.panTo(ll, { animate: true })
  }, [me, follow, data])

  const focus = (p: Poi, open = true) => {
    if (mode === '3d') { map3d.current?.focus(p); if (open) setSel(p); setQ(''); return }
    const map = mapRef.current
    if (!map || !data) return
    map.flyTo(map.unproject(p.px, data.image.maxZoom), Math.max(map.getZoom(), data.image.maxZoom - 1), { duration: 0.8 })
    if (open) setSel(p)
    setQ('')
  }
  // "Show the way": from you (or the entrance, away from the festival) to the place
  const wayPending = useRef<Poi | null>(null)
  const showWay = (p: Poi) => {
    setSel(null)
    if (me) { setWay(p); return }
    wayPending.current = p; locate()
  }
  useEffect(() => { if (me && wayPending.current) { setWay(wayPending.current); wayPending.current = null } }, [me])
  useEffect(() => {
    if (mode === '3d') map3d.current?.route(way && me ? { from: me.m, to: way.m } : null)
  }, [way, mode, me?.m[0], me?.m[1]])
  const wayLine = useRef<L.Polyline | null>(null)
  useEffect(() => {
    wayLine.current?.remove(); wayLine.current = null
    const map = mapRef.current
    if (!map || !data || !way || !me) return
    const pts = [map.unproject(me.px, data.image.maxZoom), map.unproject(way.px, data.image.maxZoom)]
    wayLine.current = L.polyline(pts, { color: festival === 'nb' ? '#FFA0D1' : '#00FF00', weight: 5, dashArray: '2 12', interactive: false }).addTo(map)
    map.flyToBounds(L.latLngBounds(pts), { padding: [60, 120], duration: 0.8 })
  }, [way, me?.px[0], me?.px[1], data, festival, mode])

  const meetsNow = useRef(meets); meetsNow.current = meets
  const lookAt = (b: MeetPin) => {
    if (mode === '3d') map3d.current?.lookAt(b.m)
    else if (mapRef.current && data) mapRef.current.flyTo(mapRef.current.unproject(b.px, data.image.maxZoom), Math.max(mapRef.current.getZoom(), data.image.maxZoom - 1), { duration: 0.8 })
  }
  // the same pins on the flat map
  useEffect(() => {
    const map = mapRef.current
    if (!map || !data || mode !== '2d') return
    const ms = meets.map((b) => L.marker(map.unproject(b.px, data.image.maxZoom), { icon: L.divIcon({ className: 'meetpin', html: meetPinHtml(b), iconSize: [0, 0], iconAnchor: [0, 0] }), zIndexOffset: 3000, title: b.label }).on('click', () => { if (!suppressClick2d.current()) setMeetId(b.id) }).addTo(map))
    return () => ms.forEach((m) => m.remove())
  }, [meets, mode, data, mapRef.current])

  // the app's other screens ask for a place here (src/banda/mapBus.ts)
  useEffect(() => {
    if (!embedded || !pois.length) return
    return mapBus.listen((id) => {
      if (id.startsWith('meetup:')) {
        const b = meetsNow.current.find((x) => x.id === id.slice(7))
        if (b) { setCats(new Set()); setWay(null); setSel(null); setTimeout(() => { lookAt(b); setMeetId(b.id) }, 350) }
        return
      }
      setMeetId(null)
      const p = findPlace(id, pois, festival)
      if (!p) { toast(t('That place isn’t on this map', 'Locul acesta nu e pe hartă'), 'warn'); return }
      setCats(new Set()); setWay(null)
      setTimeout(() => focus(p), 350) // after the map is back on screen and measured
    })
  }, [embedded, pois, festival, mode, data])
  const stageId = sel && embedded ? stageIdOf(sel, festival) : null
  const banda = (window as unknown as { BANDA?: { act: (n: string, p: unknown) => void } }).BANDA
  const playing = (() => {
    if (!stageId) return null
    const X = (window as unknown as { V6_LOGIC?: { stageNowNext: (id: string) => { now: { artist: string; end: string } | null; next: { artist: string; time: string } | null } } }).V6_LOGIC
    try { return X ? X.stageNowNext(stageId) : null } catch { return null }
  })()

  const toggleCat = (c: CatId) => setCats((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n })

  const startDownload = async () => {
    if (!data) return
    const urls3d = mode === '3d' ? await sceneUrls(dirs.map3d) : []
    const urls = [`${BASE}map/gps.json`, `${BASE}${dirs.map}/poi.json`, ...urls3d, ...tileUrls(data, 'night', data.image.maxZoom, dirs.map)]
    setDl({ open: true, done: 0, total: urls.length, running: true })
    await cacheAll(urls, (done) => setDl((d) => ({ ...d, done })))
    setDl((d) => ({ ...d, running: false }))
    toast(t('Map saved for offline use ✓', 'Harta e salvată offline ✓'), 'ok')
  }

  const zoomIn = () => {
    if (mode === '3d') map3d.current?.zoomIn()
    else mapRef.current?.zoomIn()
  }
  const zoomOut = () => {
    if (mode === '3d') map3d.current?.zoomOut()
    else mapRef.current?.zoomOut()
  }

  const near = sel ? nearby(sel, pois, lang) : null
  const SelIcon = sel ? iconOf(sel) : null
  return (
    <div className={cx('absolute inset-x-0 top-0 isolate overflow-hidden', embedded ? 'bottom-0' : 'bottom-[84px]')} style={{ background: festival === 'nb' ? '#140a24' : night ? '#0b1030' : '#7FA94F' }}>
      {/* className must stay constant: Leaflet adds its own classes to this element */}
      <div ref={el} className="bpmap h-full w-full" style={{ touchAction: 'none' }} />
      {mode === '3d' && data && (
        <div className="absolute inset-0 z-[400]" style={{ touchAction: 'none' }}>
          <FestivalMap3D
            ref={map3d}
            dir={dirs.map3d}
            theme={festival}
            pois={pois}
            cats={cats}
            lang={lang}
            me={me ? { m: me.m, heading: me.heading } : null}
            onSelect={setSel}
            meets={meets}
            onMeet={setMeetId}
            onHeading={setCamHeading}
            onFail={() => { setMode('2d'); toast(t('3D is not available on this phone, showing the map', 'Telefonul nu suportă 3D, îți arăt harta')) }}
          />
        </div>
      )}

      {/* search + filters */}
      <div className={cx('pointer-events-none absolute inset-x-0 top-0 z-[500] px-3', embedded ? 'pt-2' : 'pt-[max(10px,env(safe-area-inset-top))]')}>
        <div className="pointer-events-auto glass flex h-11 items-center gap-2 rounded-full px-4" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12), 0 10px 30px rgba(0,0,0,.35)' }}>
          <Search size={16} className="shrink-0 text-white/60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={festival === 'nb' ? minor ? t('Search: KFC, Fly Tower, medical…', 'Caută: KFC, Fly Tower, medical…') : t('Search: KFC, Fly Tower, Beer Garden…', 'Caută: KFC, Fly Tower, Beer Garden…') : t('Search: KFC, toilets, Essence…', 'Caută: KFC, toalete, Essence…')} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-white/40" />
          {q && <button onClick={() => setQ('')} aria-label="Clear"><X size={16} className="text-white/60" /></button>}
        </div>
        {results.length > 0 && (
          <div className="pointer-events-auto glass mt-2 overflow-hidden rounded-[18px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
            {results.map((p) => (
              <button key={p.id} onClick={() => focus(p)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-white/5">
                <span className="bpm-inline" dangerouslySetInnerHTML={{ __html: badgeHtml(p, lang) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{title(p, lang)}</span>
                  <span className="block text-[11px] text-white/50">{kindLabel(p, lang)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {q.trim().length >= 2 && !results.length && (
          <div className="pointer-events-auto glass mt-2 rounded-[18px] px-4 py-3 text-[14px] leading-5 text-white/80" role="status" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
            {t('Nothing on this map matches', 'Nimic pe hartă pentru')} “{q.trim()}”
          </div>
        )}
        <div className="pointer-events-auto -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1">
          {meets.map((b) => (
            <button key={b.id} onClick={() => { setWay(null); lookAt(b); setMeetId(b.id) }} aria-label={b.label} className="glass flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold">
              <span className="h-3 w-3 rounded-full" style={{ background: b.colors[1] ? `linear-gradient(90deg, ${b.colors[0]} 50%, ${b.colors[1]} 50%)` : b.colors[0], boxShadow: '0 0 0 1.5px rgba(255,255,255,.9)' }} />
              {b.who} · {b.time}
            </button>
          ))}
          {CATS.filter((c) => pois.some((p) => p.cat === c.id)).map((c) => (
            <button key={c.id} onClick={() => toggleCat(c.id)} className={cx('glass flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold', cats.has(c.id) && '!bg-white !text-black')}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color, boxShadow: '0 0 0 1.5px rgba(255,255,255,.7)' }} />
              {minor && c.id === 'bars' ? t('Coffee & drinks', 'Cafea & băuturi') : t(c.en, c.ro)}
            </button>
          ))}
        </div>
      </div>

      {/* the way to a place */}
      {way && me && (
        <div className="absolute inset-x-3 bottom-4 z-[500] mr-[56px] flex items-center gap-3 rounded-[18px] bg-[#0b0d0b] py-2.5 pl-4 pr-2 text-white" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.16), 0 10px 30px rgba(0,0,0,.45)' }} role="status">
          <Footprints size={20} className="shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-bold leading-5">{title(way, lang)}</div>
            <div className="text-[12px] leading-4 text-white/60">{t('About', 'Cam')} {walkFrom(me.m, way.m)} min · {me.demo ? t('from the entrance', 'de la intrare') : t('straight line, follow the paths', 'linie dreaptă, urmează aleile')}</div>
          </div>
          <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" onClick={() => setWay(null)} aria-label={t('Clear the way', 'Șterge traseul')}><X size={18} /></button>
        </div>
      )}

      {/* controls */}
      <div className="absolute bottom-4 right-3 z-[500] flex flex-col gap-2" style={{ touchAction: 'manipulation' }}>
        <button type="button" className="glass flex h-11 w-11 items-center justify-center rounded-full active:scale-95" onClick={zoomIn} aria-label={t('Zoom in', 'Mărește')}>
          <Plus size={18} />
        </button>
        <button type="button" className="glass flex h-11 w-11 items-center justify-center rounded-full active:scale-95" onClick={zoomOut} aria-label={t('Zoom out', 'Micșorează')}>
          <Minus size={18} />
        </button>
        {mode === '3d' && (
          <button type="button" className="glass flex h-11 w-11 items-center justify-center rounded-full active:scale-95" onClick={() => map3d.current?.home()} aria-label={t('Reset view', 'Resetează vederea')}>
            <Navigation2 size={18} style={{ transform: `rotate(${-camHeading}deg)` }} className="text-accent" />
          </button>
        )}
        <button type="button" className="glass flex h-11 w-11 items-center justify-center rounded-full active:scale-95" onClick={locate} aria-label={t('Where am I', 'Unde sunt')}>
          <LocateFixed size={18} className={cx(me && follow && 'text-accent')} />
        </button>
        {/* the native app ships the whole map inside, it is always offline */}
        {!Capacitor.isNativePlatform() && (
          <button type="button" className="glass flex h-11 w-11 items-center justify-center rounded-full active:scale-95" onClick={() => setDl((d) => ({ ...d, open: true }))} aria-label={t('Offline map', 'Hartă offline')}>
            <Download size={18} />
          </button>
        )}
      </div>

      {/* point details */}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? kindLabel(sel, lang) : ''}>
        {sel && SelIcon && (
          <div className="pb-4">
            <div className="flex items-center gap-4">
              {LOGO_KINDS.has(sel.kind) ? (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] text-[15px] font-black tracking-tight" style={{ background: brandColors(sel.name)[0], color: brandColors(sel.name)[1], boxShadow: '0 0 0 2px rgba(255,255,255,.85)' }}>
                  {badgeText(sel.name)}
                </div>
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full" style={{ background: colorOf(sel), boxShadow: '0 0 0 2px rgba(255,255,255,.85)' }}>
                  <SelIcon size={28} color="#fff" strokeWidth={2.2} />
                </div>
              )}
              <div className="min-w-0">
                <div className="h-display text-[26px] leading-none">{title(sel, lang)}</div>
                <div className="mt-1.5 text-[12px] text-white/55">
                  {festival === 'nb'
                    ? <>{kindLabel(sel, lang)} · <b className="text-white/80">{t('NIBIRU official map', 'Harta oficială NIBIRU')}</b></>
                    : <>{t('On the official map', 'Pe harta oficială')}: <b className="text-white/80">{sel.kind === 'fac' ? t('icon', 'iconiță') : sel.marker}</b></>}
                </div>
              </div>
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-white/85">{describe(sel, lang)}</p>
            {near && (
              <div className="mt-4 flex items-center gap-2 rounded-[16px] bg-white/[.06] px-3 py-2.5 text-[13px]">
                <MapPin size={16} className="text-accent" />
                <span>{t('Near', 'Lângă')} <b>{near.name}</b> · ~{near.minutes} {t('min walk', 'min pe jos')}</span>
              </div>
            )}
            {me && (
              <div className="mt-2 flex items-center gap-2 rounded-[16px] bg-accent/10 px-3 py-2.5 text-[13px] text-accent">
                <LocateFixed size={16} />
                <span>{t('From you', 'De la tine')}: ~{Math.round((Math.hypot(me.m[0] - sel.m[0], me.m[1] - sel.m[1]) * 1.25) / 10) * 10} m · {walkFrom(me.m, sel.m)} min</span>
              </div>
            )}
            {playing && (playing.now || playing.next) && (
              <p className="mt-3 text-[14px] leading-relaxed text-white/85">
                {playing.now ? <><b>{playing.now.artist}</b> {t('is on until', 'cântă până la')} {playing.now.end}</> : <>{t('Next', 'Urmează')}: <b>{playing.next!.artist}</b>, {playing.next!.time}</>}
              </p>
            )}
            <button className="btn btn-primary btn-l mt-4 w-full" onClick={() => showWay(sel)}>
              {t('Show the way', 'Arată drumul')}
            </button>
            {stageId && (
              <button className="btn btn-quiet btn-l mt-2 w-full" onClick={() => { setSel(null); banda?.act('stage-lineup', { id: stageId }) }}>
                {t('See who’s playing', 'Vezi cine cântă')}
              </button>
            )}
          </div>
        )}
      </Sheet>

      {/* a meeting point: who, where, the way there and the light that only this meetup has */}
      <Sheet open={!!meet} onClose={() => setMeetId(null)} title={t('Meeting point', 'Punct de întâlnire')}>
        {meet && (
          <div className="pb-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-full" style={{ background: meet.colors[1] ? `linear-gradient(90deg, ${meet.colors[0]} 50%, ${meet.colors[1]} 50%)` : meet.colors[0], boxShadow: '0 0 0 2px rgba(255,255,255,.85)' }} />
              <div className="min-w-0">
                <div className="h-display text-[26px] leading-none">{meet.place}</div>
                <div className="mt-1.5 text-[14px] leading-5 text-white/70">{meet.who} · {meet.line}</div>
              </div>
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-white/85">{t(`Can’t see each other in the crowd? Everyone in this meetup has the same light: ${meet.light.toLowerCase()}. Hold it up and look for the same.`, `Nu vă vedeți în mulțime? Toți cei din întâlnire aveți aceeași lumină: ${meet.light.toLowerCase()}. Ține telefonul sus și caută aceeași culoare.`)}</p>
            <button className="btn btn-primary btn-l mt-4 w-full" onClick={() => { const id = meet.id; setMeetId(null); banda?.act('beacon-open', { id }) }}>{t('Light the beacon', 'Aprinde lumina')}</button>
            <button className="btn btn-quiet btn-l mt-2 w-full" onClick={() => { const p = { ...meet.spot, m: meet.m, px: meet.px, name: meet.place, desc: undefined, kind: 'exp' as const }; setMeetId(null); showWay(p) }}>{t('Show the way', 'Arată drumul')}</button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className="btn btn-quiet btn-l" onClick={() => { const id = meet.chat; setMeetId(null); banda?.act('open-chat', { id }) }}>{t('Open chat', 'Deschide chatul')}</button>
              <button className="btn btn-quiet btn-l" onClick={() => { const id = meet.id; setMeetId(null); banda?.act('meetup-end', { id }) }}>{t('End meetup', 'Încheie')}</button>
            </div>
          </div>
        )}
      </Sheet>

      {/* offline download */}
      <Sheet open={dl.open} onClose={() => setDl((d) => ({ ...d, open: false }))} title={t('Offline map', 'Hartă offline')}>
        <div className="pb-4 text-[14px] leading-relaxed text-white/80">
          <p>{t('The network gets crowded at the festival. Save the whole map (a few MB) and it works without signal.', 'La festival rețeaua e aglomerată. Salvează toată harta (câțiva MB) și merge și fără semnal.')}</p>
          {dl.total > 0 && (
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-accent transition-[width]" style={{ width: `${(dl.done / dl.total) * 100}%` }} />
            </div>
          )}
          <button className="btn btn-primary btn-l mt-4 w-full" disabled={dl.running} onClick={startDownload}>
            {dl.running ? `${Math.round((dl.done / Math.max(1, dl.total)) * 100)}%` : dl.total && dl.done === dl.total ? t('Saved ✓ · update', 'Salvată ✓ · actualizează') : t('Download map', 'Descarcă harta')}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
