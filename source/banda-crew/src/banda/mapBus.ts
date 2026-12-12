/**
 * How the BANDA engine and the app's own map talk. The engine asks for a place by its own id (BANDA.act('map-focus', …):
 * the safety sheet, info pages, rewards, a chat's meeting point, an artist's stage); the map shows it, with its own sheet.
 * A request made before the map has loaded waits here until it has.
 */
type Listener = (marker: string) => void
let waiting: string | null = null
let listener: Listener | null = null
export const mapBus = {
  show(marker: string) { if (listener) listener(marker); else waiting = marker },
  listen(fn: Listener) {
    listener = fn
    if (waiting) { const m = waiting; waiting = null; fn(m) }
    return () => { if (listener === fn) listener = null }
  },
  clear() { waiting = null },
}

/** The meeting points agreed in the chats, each with its own light (parts/meetup-beacon.js, window.V11_BEACON). */
export interface Meetup { id: string; chat: string; who: string; place: string; marker: string; time: string; line: string; light: string; colors: string[]; ink: string }
const beacon = () => (window as unknown as { V11_BEACON?: { list: () => Meetup[]; on: (f: () => void) => () => void } }).V11_BEACON
export const meetups = { list: () => beacon()?.list() ?? [], on: (f: () => void) => beacon()?.on(f) ?? (() => undefined) }

/* The engine opens its own place sheet, written for the map this one replaced. Same buttons, but the map answers. */
interface Payload { value?: string; id?: string; kind?: string }
interface Ctx { S: { sheet: unknown }; L: { stageById: (id?: string) => { marker: string } | null } }
type Action = (p: Payload) => unknown
const toMap = (marker: (p: Payload, c: Ctx) => string | undefined) => (p: Payload, c: Ctx, base: Action) => {
  base(p)
  c.S.sheet = null
  const m = marker(p, c)
  return () => { if (m) mapBus.show(m) }
}
const W = window as unknown as { V10_EXT?: { list: unknown[] } }
;(W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
  id: 'crew-map',
  wrap: {
    'map-focus': toMap((p) => (p.kind?.startsWith('meetup:') ? p.kind : p.value)), // a chat's meeting point opens its own pin
    'show-stage': toMap((p, c) => c.L.stageById(p.id)?.marker),
  },
})
