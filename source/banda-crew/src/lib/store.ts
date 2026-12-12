import { clip } from '../assets'
import { slice, uid } from './slice'
import { EVENTS, PEOPLE, MEET_COLORS, type EventId, type AgeBand, type Person, type Artist } from '../data/catalog'
import { toMin, nowMin, fmt, type Clock } from './clock'
import type { Lang } from './i18n'

/* =========================================================================
   Device identity. Each demo phone is an iframe named "A" or "B"; window.name
   survives navigation so each phone keeps its own signed-in user.
   ========================================================================= */
function deviceId(): string {
  if (typeof window === 'undefined') return 'A'
  const hashQuery = window.location.hash.includes('?') ? window.location.hash.slice(window.location.hash.indexOf('?')) : ''
  const q = new URLSearchParams(window.location.search).get('d') ?? new URLSearchParams(hashQuery).get('d')
  if (q) window.name = q
  return window.name === 'B' ? 'B' : window.name === 'A' ? 'A' : 'A'
}
export const DEVICE = deviceId()

export interface DeviceState {
  userId: string | null
  lang: Lang
  onboarded: boolean
  seenTwin: boolean
}
export const device = slice<DeviceState>(`device:${DEVICE}`, () => ({ userId: null, lang: 'en', onboarded: false, seenTwin: false }))

/* =========================================================================
   Shared "server" state (the realtime backend in production).
   ========================================================================= */
export interface User {
  id: string
  name: string
  age: number
  band: AgeBand
  photo?: string
  from: string
  uid?: string
  pass?: string
  checkIn?: string
  likes: string[]
  passes: string[]
  bio: { en: string; ro: string }
  vibes: string[]
  crew?: { name: string; size: number }
  bot?: boolean
  createdAt: number
  /** Who may wave at this person. Unset means 'sets'. See `canWave`. */
  waves?: WavePolicy
}
/** sets: anyone going to my sets · feed: people I've said "Me too" with · met: only people I tapped wristbands with · nobody: paused */
export type WavePolicy = 'sets' | 'feed' | 'met' | 'nobody'
export type MatchSource = 'swipe' | 'twin' | 'met' | 'crew'
export interface Match {
  id: string
  a: string
  b: string
  at: number
  source: MatchSource
  event: EventId
}
export interface Message {
  id: string
  matchId: string
  from: string
  text: string
  at: number
  kind?: 'text' | 'meetup' | 'guardian' | 'system' | 'dedicatie'
  meetupId?: string
  held?: boolean
  lyricId?: string
}
export interface Met {
  id: string
  a: string
  b: string
  at: number
  festTime: string
  stage: string
  color: string
  event: EventId
}
export interface Crew {
  id: string
  name: string
  members: string[]
  color: string
  at: number
  event: EventId
}
export interface Stamp {
  id: string
  event: EventId
  stage: string
  night: number
  at: number
}
export interface DropCatch {
  id: string
  user: string
  setId: string
  festTime: string
  at: number
}
export interface DropLive {
  setId: string
  startAt: number
  durationMs: number
  bpm: number
}
export interface Clip {
  id: string
  src: string
  by: string
  at: number
  festTime: string
  stage?: string
  drop?: boolean
  kind: 'demo' | 'upload' | 'drop'
}
export interface Reel {
  id: string
  crewId?: string
  by: string
  artist: string
  song: string
  clipIds: string[]
  at: number
  shares: number
  event: EventId
}
export interface Meetup {
  id: string
  matchId: string
  totem: number
  minute: string
  color: string
  reason: string
  status: 'proposed' | 'accepted' | 'met'
  arrivals: Record<string, number>
  at: number
  event: EventId
}
export type FlagCategory = 'private_meetup' | 'secrecy' | 'age_probe' | 'off_platform' | 'pressure' | 'substances' | 'images' | 'age_gap'
export interface Flag {
  id: string
  messageId?: string
  matchId?: string
  from: string
  to?: string
  categories: FlagCategory[]
  score: number
  excerpt: string
  at: number
  status: 'open' | 'reviewed' | 'escalated' | 'dismissed'
  action: 'nudged' | 'held' | 'blocked'
  nudgeAccepted?: boolean
}
export interface Handshake {
  code: string
  from: string
  at: number
  status: 'waiting' | 'done' | 'blocked'
  with?: string
  color?: string
  result?: HandshakeResult
}
export interface HandshakeResult {
  ok: boolean
  reason?: string
  metId?: string
  crewId?: string
  cardsAB?: string[] // card given to "from" (A) by B
  cardsBA?: string[]
  color: string
  stage: string
  festTime: string
}
export interface PerkClaim {
  stage: string
  event: EventId
  at: number
  redeemed?: number
  code: string
}
export interface LogEvent {
  id: string
  t: number
  type: string
  user?: string
  meta?: Record<string, string | number | boolean | undefined>
}

export interface Shout {
  id: string
  user: string
  setId?: string
  text: string
  at: number
  event: EventId
}

export interface World {
  eventId: EventId
  clock: Clock
  users: Record<string, User>
  swipes: Record<string, Record<string, 'like' | 'pass'>>
  matches: Match[]
  messages: Message[]
  met: Met[]
  crews: Crew[]
  inventory: Record<string, Record<string, number>>
  packs: Record<string, { available: number; opened: number }>
  stamps: Record<string, Stamp[]>
  drops: DropCatch[]
  drop: DropLive | null
  rolls: Record<string, Clip[]>
  reels: Reel[]
  meetups: Meetup[]
  flags: Flag[]
  handshakes: Handshake[]
  perks: Record<string, PerkClaim[]>
  twins: Record<string, { twinId: string; gift?: { artist: string; song: string }; sharedSet?: string; at: number }>
  log: LogEvent[]
  totemCheckins: { id: string; user: string; totem: number; at: number; event: EventId }[]
  presale: { user: string; at: number; event: EventId }[]
  /** Feed: short public notes tied to a set (see Meet). */
  shouts: Shout[]
  /** Feed: who tapped "Me too", joined a solo group or voted, keyed by card id. */
  joins: Record<string, string[]>
}

const initialWorld = (): World => ({
  eventId: 'bp27',
  clock: { festMin: toMin('22:52'), realAt: Date.now(), speed: 1 },
  users: {},
  swipes: {},
  matches: [],
  messages: [],
  met: [],
  crews: [],
  inventory: {},
  packs: {},
  stamps: {},
  drops: [],
  drop: null,
  rolls: {},
  reels: [],
  meetups: [],
  flags: [],
  handshakes: [],
  perks: {},
  twins: {},
  log: [],
  totemCheckins: [],
  presale: [],
  shouts: [],
  joins: {},
})

export const world = slice<World>('world', initialWorld)

/* ------------------------------------------------------------------ utils */
export const ev = (w: World = world.get()) => EVENTS[w.eventId]
export const BOTS: Record<string, User> = Object.fromEntries(
  PEOPLE.map((p: Person) => [
    p.id,
    { id: p.id, name: p.name, age: p.age, band: p.band, photo: p.photo, from: p.from, likes: p.likes, passes: [], bio: p.bio, vibes: p.vibes, crew: p.crew, bot: true, createdAt: 0 } as User,
  ]),
)
export const getUser = (id: string | null | undefined, w: World = world.get()): User | undefined => (id ? w.users[id] ?? BOTS[id] : undefined)
export const allPeople = (w: World = world.get()): User[] => [...Object.values(BOTS), ...Object.values(w.users)]
export const artistById = (id: string): Artist | undefined => {
  for (const e of Object.values(EVENTS)) {
    const a = e.artists.find((x) => x.id === id)
    if (a) return a
  }
}
export const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}
export const festNow = (w: World = world.get()) => nowMin(w.clock)
export const festTime = (w: World = world.get(), seconds = false) => fmt(festNow(w), seconds)

function log(w: World, type: string, user?: string, meta?: LogEvent['meta']): World {
  const e: LogEvent = { id: uid('e'), t: Date.now(), type, user, meta }
  return { ...w, log: [e, ...w.log].slice(0, 600) }
}
export const track = (type: string, user?: string, meta?: LogEvent['meta']) => world.set((w) => log(w, type, user, meta))

export function useMe() {
  const d = device.use()
  const w = world.use()
  return { me: getUser(d.userId, w), w, d }
}

/* ------------------------------------------------------------ age safety */
export const sameBand = (a?: User, b?: User) => !!a && !!b && a.band === b.band
export const metInPerson = (a: string, b: string, w: World = world.get()) => w.met.some((m) => (m.a === a && m.b === b) || (m.a === b && m.b === a))
/** Hard rule: minors never talk to adults; minors only connect with people met in person. */
export const canConnect = (a?: User, b?: User, w: World = world.get()) => {
  if (!a || !b || !sameBand(a, b)) return false
  if (a.band === 'minor') return metInPerson(a.id, b.id, w)
  return true
}

/* ----------------------------------------------------------------- auth */
export function signInWristband(wb: { uid: string; name: string; age: number; photo?: string; from: string; checkIn: string; pass: string }) {
  const id = 'u-' + wb.uid.replace(/[^A-Z0-9]/gi, '').toLowerCase()
  world.set((w) => {
    const exists = w.users[id]
    const user: User = exists ?? {
      id,
      name: wb.name,
      age: wb.age,
      band: wb.age < 18 ? 'minor' : 'adult',
      photo: wb.age < 18 ? undefined : wb.photo,
      from: wb.from,
      uid: wb.uid,
      pass: wb.pass,
      checkIn: wb.checkIn,
      likes: [],
      passes: [],
      bio: { en: 'Here for the music and the people.', ro: 'Aici pentru muzică și oameni.' },
      vibes: [],
      createdAt: Date.now(),
    }
    const packs = w.packs[id] ?? { available: 1, opened: 0 }
    let next: World = { ...w, users: { ...w.users, [id]: user }, packs: { ...w.packs, [id]: packs } }
    if (!w.stamps[id]) next = { ...next, stamps: { ...next.stamps, [id]: seedStamps(id) } }
    if (!w.rolls[id]) next = { ...next, rolls: { ...next.rolls, [id]: seedRoll(id, w) } }
    return log(next, exists ? 'wristband_rescan' : 'wristband_signin', id, { band: user.band })
  })
  device.patch({ userId: id })
  return id
}
export function signOut() {
  device.patch({ userId: null, onboarded: false, seenTwin: false })
}

function seedStamps(userId: string): Stamp[] {
  // Earlier NIBIRU nights this season (retention demo)
  const nights = [3, 4, 9, 11, 16, 17, 22]
  const stages = ['arena', 'center', 'promenade']
  return nights.map((n, i) => ({ id: uid('st'), event: 'nb27' as EventId, stage: stages[i % 3], night: n, at: Date.now() - (23 - n) * 86400000 }))
}
function seedRoll(userId: string, w: World): Clip[] {
  const pre = w.eventId === 'bp27' ? 'bp' : 'nb'
  const pick = hash(userId) > 0.5 ? [1, 3, 5] : [2, 4, 6]
  const stages = EVENTS[w.eventId].stages
  return pick.map((n, i) => ({ id: uid('c'), src: clip(pre as 'bp' | 'nb', n), by: userId, at: Date.now() - (3 - i) * 3600000, festTime: fmt(festNow(w) - (3 - i) * 50), stage: stages[i % stages.length].id, kind: 'demo' as const }))
}

/* --------------------------------------------------------------- swipes */
export function likeArtist(userId: string, artistId: string, like: boolean) {
  world.set((w) => {
    const u = w.users[userId]
    if (!u) return w
    const likes = like ? Array.from(new Set([...u.likes, artistId])) : u.likes.filter((x) => x !== artistId)
    const passes = !like ? Array.from(new Set([...u.passes, artistId])) : u.passes.filter((x) => x !== artistId)
    return log({ ...w, users: { ...w.users, [userId]: { ...u, likes, passes } } }, like ? 'artist_like' : 'artist_pass', userId, { artist: artistId })
  })
}

/** People going to the same sets (same age band; minors only met-in-person). */
export function discover(me: User, w: World = world.get()) {
  const e = EVENTS[w.eventId]
  const evArtists = new Set(e.artists.map((a) => a.id))
  const swiped = w.swipes[me.id] ?? {}
  const myLikes = new Set(me.likes.filter((a) => evArtists.has(a)))
  return allPeople(w)
    .filter((p) => p.id !== me.id && !swiped[p.id] && canConnect(me, p, w))
    .map((p) => {
      const shared = p.likes.filter((a) => myLikes.has(a))
      return { p, shared, score: shared.length + hash(me.id + p.id) * 0.5 }
    })
    .filter((x) => x.shared.length > 0 || me.likes.length === 0)
    .sort((a, b) => b.score - a.score)
}

export function swipePerson(meId: string, targetId: string, dir: 'like' | 'pass'): Match | null {
  let created: Match | null = null
  world.set((w) => {
    const me = getUser(meId, w)
    const t = getUser(targetId, w)
    if (!me || !t || !canConnect(me, t, w)) return w
    // A wave only lands if the other person's setting allows it (answering their wave always does).
    if (dir === 'like' && !canWave(me, t, w)) return w
    const mine = { ...(w.swipes[meId] ?? {}), [targetId]: dir }
    let next: World = log({ ...w, swipes: { ...w.swipes, [meId]: mine } }, dir === 'like' ? 'person_like' : 'person_pass', meId, { target: targetId })
    if (dir === 'like') {
      const overlap = t.likes.filter((a) => me.likes.includes(a)).length
      const theyLike = t.bot ? overlap >= 2 || hash(meId + targetId) > 0.45 : w.swipes[targetId]?.[meId] === 'like'
      const already = w.matches.find((m) => (m.a === meId && m.b === targetId) || (m.b === meId && m.a === targetId))
      if (theyLike && !already) {
        created = { id: uid('m'), a: meId, b: targetId, at: Date.now(), source: 'swipe', event: w.eventId }
        next = log({ ...next, matches: [created, ...next.matches] }, 'match', meId, { with: targetId, source: 'swipe' })
      }
    }
    return next
  })
  return created
}

export function ensureMatch(a: string, b: string, source: MatchSource): Match | null {
  let m: Match | null = null
  world.set((w) => {
    const A = getUser(a, w)
    const B = getUser(b, w)
    if (!canConnect(A, B, w)) return w
    const found = w.matches.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))
    if (found) {
      m = found
      return w
    }
    m = { id: uid('m'), a, b, at: Date.now(), source, event: w.eventId }
    return log({ ...w, matches: [m, ...w.matches] }, 'match', a, { with: b, source })
  })
  return m
}

export const matchesOf = (userId: string, w: World = world.get()) => w.matches.filter((m) => m.a === userId || m.b === userId)
export const otherOf = (m: Match, me: string) => (m.a === me ? m.b : m.a)
export const messagesOf = (matchId: string, w: World = world.get()) => w.messages.filter((x) => x.matchId === matchId).sort((a, b) => a.at - b.at)

/* ---------------------------------------------------------------- chat */
export function sendMessage(msg: Omit<Message, 'id' | 'at'>): Message | null {
  let out: Message | null = null
  world.set((w) => {
    const m = w.matches.find((x) => x.id === msg.matchId)
    if (!m) return w
    const A = getUser(m.a, w)
    const B = getUser(m.b, w)
    if (!canConnect(A, B, w)) return log(w, 'chat_blocked_age', msg.from)
    out = { ...msg, id: uid('msg'), at: Date.now() }
    return log({ ...w, messages: [...w.messages, out] }, msg.kind === 'meetup' ? 'meetup_proposed' : 'message', msg.from, { match: msg.matchId })
  })
  return out
}

export function addFlag(f: Omit<Flag, 'id' | 'at' | 'status'>) {
  world.set((w) => log({ ...w, flags: [{ ...f, id: uid('f'), at: Date.now(), status: 'open' }, ...w.flags] }, 'guardian_flag', f.from, { score: Math.round(f.score * 100), cats: f.categories.join(',') }))
}
export function updateFlag(id: string, p: Partial<Flag>) {
  world.set((w) => ({ ...w, flags: w.flags.map((f) => (f.id === id ? { ...f, ...p } : f)) }))
}

/* ------------------------------------------------------------- meetups */
export function createMeetup(m: Omit<Meetup, 'id' | 'at' | 'arrivals' | 'status' | 'event'>): Meetup {
  const mu: Meetup = { ...m, id: uid('mu'), at: Date.now(), arrivals: {}, status: 'proposed', event: world.get().eventId }
  world.set((w) => log({ ...w, meetups: [mu, ...w.meetups] }, 'meetup_created', undefined, { totem: m.totem }))
  return mu
}
export function acceptMeetup(id: string, by: string) {
  world.set((w) => log({ ...w, meetups: w.meetups.map((m) => (m.id === id ? { ...m, status: m.status === 'met' ? 'met' : 'accepted' } : m)) }, 'meetup_accepted', by))
}
/** Scanning a totem QR: "I'm here" with zero GPS. */
export function totemCheckIn(userId: string, totem: number) {
  let arrivedFor: Meetup | undefined
  world.set((w) => {
    let next: World = { ...w, totemCheckins: [{ id: uid('tc'), user: userId, totem, at: Date.now(), event: w.eventId }, ...w.totemCheckins] }
    next = log(next, 'totem_checkin', userId, { totem })
    next = {
      ...next,
      meetups: next.meetups.map((m) => {
        const match = next.matches.find((x) => x.id === m.matchId)
        if (!match || m.totem !== totem || (match.a !== userId && match.b !== userId) || m.status === 'met') return m
        const arrivals = { ...m.arrivals, [userId]: Date.now() }
        const other = otherOf(match, userId)
        const bothHere = !!arrivals[other] || !!getUser(other, next)?.bot
        const upd: Meetup = { ...m, arrivals, status: bothHere ? 'met' : 'accepted' }
        arrivedFor = upd
        return upd
      }),
    }
    if (arrivedFor?.status === 'met') {
      const match = next.matches.find((x) => x.id === arrivedFor!.matchId)!
      next = recordMet(next, match.a, match.b, arrivedFor.color, ev(next).totems.find((t) => t.id === totem)?.near)
      next = log(next, 'meetup_completed', userId, { totem })
      // bonus pack for meeting IRL
      const p = next.packs[userId] ?? { available: 0, opened: 0 }
      next = { ...next, packs: { ...next.packs, [userId]: { ...p, available: p.available + 1 } } }
    }
    return next
  })
  return arrivedFor as Meetup | undefined
}

/* -------------------------------------------------------- met / crews */
function recordMet(w: World, a: string, b: string, color: string, stage?: string): World {
  if (metInPerson(a, b, w)) return w
  const e = ev(w)
  const m: Met = { id: uid('met'), a, b, at: Date.now(), festTime: fmt(festNow(w)), stage: stage ?? currentStage(w), color, event: w.eventId }
  return log({ ...w, met: [m, ...w.met] }, 'met_for_real', a, { with: b, stage: m.stage, event: e.id })
}
export function currentStage(w: World = world.get()) {
  const e = ev(w)
  const now = festNow(w)
  const live = e.sets.find((s) => toMin(s.start) <= now && now < toMin(s.end))
  return live?.stage ?? e.stages[0].id
}
export const crewOf = (userId: string, w: World = world.get()) => w.crews.find((c) => c.event === w.eventId && c.members.includes(userId))

export function createHandshake(from: string): Handshake {
  const code = Math.random().toString(36).slice(2, 8).toUpperCase()
  const hs: Handshake = { code, from, at: Date.now(), status: 'waiting' }
  // one live code per person: older waiting codes from the same user expire immediately
  world.set((w) => ({ ...w, handshakes: [hs, ...w.handshakes.filter((h) => Date.now() - h.at < 10 * 60000 && !(h.from === from && h.status === 'waiting'))].slice(0, 30) }))
  return hs
}

const CREW_NAMES = ['Laser Lizards', 'Sandstorm Six', 'Midnight Mosh', 'Planet Pinks', 'Drop Squad', 'Shoreline Gang', 'Wristband Wolves', 'Golden Hour Club', 'Nebula Crew', 'Ferris Wheelers']

/** Face-to-face scan. Creates "Met for real", forms/joins a crew and trades a missing card both ways. */
export function completeHandshake(code: string, scannerId: string): HandshakeResult {
  let result: HandshakeResult = { ok: false, reason: 'not_found', color: '#fff', stage: '', festTime: '' }
  world.set((w) => {
    const hs = w.handshakes.find((h) => h.code === code)
    if (!hs) return w
    const A = getUser(hs.from, w)
    const B = getUser(scannerId, w)
    const color = MEET_COLORS[Math.floor(hash(code) * MEET_COLORS.length)].hex
    const stage = currentStage(w)
    const ft = fmt(festNow(w))
    if (!A || !B || A.id === B.id) return w
    if (!sameBand(A, B)) {
      result = { ok: false, reason: 'age_band', color: '#FF453A', stage, festTime: ft }
      let n = { ...w, handshakes: w.handshakes.map((h) => (h.code === code ? { ...h, status: 'blocked' as const, with: B.id, result } : h)) }
      n = log(n, 'handshake_blocked_age', B.id, { with: A.id })
      return n
    }
    let next = recordMet(w, A.id, B.id, color, stage)
    const met = next.met.find((m) => (m.a === A.id && m.b === B.id) || (m.a === B.id && m.b === A.id))
    // crew formation by touch
    let crews = next.crews
    const ca = crews.find((c) => c.event === w.eventId && c.members.includes(A.id))
    const cb = crews.find((c) => c.event === w.eventId && c.members.includes(B.id))
    let crewId: string
    if (ca && cb && ca.id !== cb.id) {
      // merge B's crew into A's
      crews = crews.filter((c) => c.id !== cb.id).map((c) => (c.id === ca.id ? { ...c, members: Array.from(new Set([...c.members, ...cb.members])) } : c))
      crewId = ca.id
    } else if (ca || cb) {
      const c = (ca ?? cb)!
      crews = crews.map((x) => (x.id === c.id ? { ...x, members: Array.from(new Set([...x.members, A.id, B.id])) } : x))
      crewId = c.id
    } else {
      const nc: Crew = { id: uid('crew'), name: CREW_NAMES[Math.floor(hash(A.id + B.id) * CREW_NAMES.length)], members: [A.id, B.id], color, at: Date.now(), event: w.eventId }
      crews = [nc, ...crews]
      crewId = nc.id
      next = log(next, 'crew_formed', A.id, { with: B.id })
    }
    next = { ...next, crews }
    // card trade: each receives one card the other owns and they lack
    const invA = { ...(next.inventory[A.id] ?? {}) }
    const invB = { ...(next.inventory[B.id] ?? {}) }
    const evArtists = ev(next).artists.map((a) => a.id)
    const pickFor = (giver: Record<string, number>, receiver: Record<string, number>) => {
      const candidates = evArtists.filter((id) => (giver[id] ?? 0) > 0 && !(receiver[id] > 0))
      if (candidates.length) {
        const dupes = candidates.filter((id) => giver[id] > 1)
        const pool = dupes.length ? dupes : candidates
        return pool[Math.floor(hash(code + Object.keys(receiver).length) * pool.length)]
      }
      // giver has nothing new for receiver: a random missing card is minted ("met-for-real" bonus)
      const missing = evArtists.filter((id) => !(receiver[id] > 0))
      return missing.length ? missing[Math.floor(hash(code + 'x') * missing.length)] : undefined
    }
    const toA = pickFor(invB, invA)
    const toB = pickFor(invA, invB)
    if (toA) invA[toA] = (invA[toA] ?? 0) + 1
    if (toB) invB[toB] = (invB[toB] ?? 0) + 1
    next = { ...next, inventory: { ...next.inventory, [A.id]: invA, [B.id]: invB } }
    if (toA || toB) next = log(next, 'card_trade', B.id, { with: A.id })
    result = { ok: true, metId: met?.id, crewId, cardsAB: toA ? [toA] : [], cardsBA: toB ? [toB] : [], color, stage, festTime: ft }
    next = { ...next, handshakes: next.handshakes.map((h) => (h.code === code ? { ...h, status: 'done' as const, with: B.id, color, result } : h)) }
    // a face-to-face connection unlocks chat (incl. minor↔minor)
    const exists = next.matches.find((m) => (m.a === A.id && m.b === B.id) || (m.b === A.id && m.a === B.id))
    if (!exists) next = { ...next, matches: [{ id: uid('m'), a: A.id, b: B.id, at: Date.now(), source: 'met' as MatchSource, event: next.eventId }, ...next.matches] }
    return log(next, 'handshake', B.id, { with: A.id })
  })
  checkPerks(scannerId)
  const hs = world.get().handshakes.find((h) => h.code === code)
  if (hs) checkPerks(hs.from)
  return result
}

/** Demo helper: simulate scanning a nearby attendee (bot) face to face. */
export function handshakeWithBot(meId: string, botId: string) {
  const hs = createHandshake(botId)
  return completeHandshake(hs.code, meId)
}

/* ------------------------------------------------------------ packs */
export function openPack(userId: string): string[] {
  let drawn: string[] = []
  world.set((w) => {
    const p = w.packs[userId] ?? { available: 0, opened: 0 }
    if (p.available <= 0) return w
    const e = ev(w)
    const rng = (k: number) => hash(userId + p.opened + ':' + k + ':' + Date.now())
    const rares = e.artists.filter((a) => a.rare)
    const commons = e.artists.filter((a) => !a.rare)
    const rare = rares[Math.floor(rng(99) * rares.length)]
    const picks: string[] = []
    for (let i = 0; i < 4; i++) picks.push(commons[Math.floor(rng(i) * commons.length)].id)
    drawn = [...picks, rare.id]
    const inv = { ...(w.inventory[userId] ?? {}) }
    drawn.forEach((id) => (inv[id] = (inv[id] ?? 0) + 1))
    return log(
      { ...w, inventory: { ...w.inventory, [userId]: inv }, packs: { ...w.packs, [userId]: { available: p.available - 1, opened: p.opened + 1 } } },
      'pack_opened',
      userId,
      { rare: rare.id },
    )
  })
  checkPerks(userId)
  return drawn
}
export function grantPack(userId: string, n = 1, reason = 'bonus') {
  world.set((w) => {
    const p = w.packs[userId] ?? { available: 0, opened: 0 }
    return log({ ...w, packs: { ...w.packs, [userId]: { ...p, available: p.available + n } } }, 'pack_granted', userId, { reason })
  })
}
export function checkPerks(userId: string) {
  world.set((w) => {
    const e = ev(w)
    const inv = w.inventory[userId] ?? {}
    const have = w.perks[userId] ?? []
    let next = w
    for (const s of e.stages) {
      const set = e.artists.filter((a) => a.stage === s.id)
      const complete = set.every((a) => (inv[a.id] ?? 0) > 0)
      if (complete && !have.some((p) => p.stage === s.id && p.event === e.id)) {
        const claim: PerkClaim = { stage: s.id, event: e.id, at: Date.now(), code: `${s.short}-${Math.random().toString(36).slice(2, 7).toUpperCase()}` }
        next = log({ ...next, perks: { ...next.perks, [userId]: [...(next.perks[userId] ?? []), claim] } }, 'stage_set_complete', userId, { stage: s.id })
      }
    }
    return next
  })
}
export function redeemPerk(userId: string, code: string) {
  world.set((w) => log({ ...w, perks: { ...w.perks, [userId]: (w.perks[userId] ?? []).map((p) => (p.code === code ? { ...p, redeemed: Date.now() } : p)) } }, 'perk_redeemed', userId, { code }))
}

/* ------------------------------------------------------- passport */
export function stampPassport(userId: string, stage: string): Stamp | null {
  let st: Stamp | null = null
  world.set((w) => {
    const list = w.stamps[userId] ?? []
    const night = w.eventId === 'nb27' ? 23 : 3
    if (list.some((s) => s.event === w.eventId && s.stage === stage && s.night === night)) return w
    st = { id: uid('st'), event: w.eventId, stage, night, at: Date.now() }
    return log({ ...w, stamps: { ...w.stamps, [userId]: [...list, st] } }, 'passport_stamp', userId, { stage })
  })
  if (st) {
    const n = (world.get().stamps[userId] ?? []).length
    if (n % 3 === 0) grantPack(userId, 1, 'passport_milestone')
  }
  return st
}

/* ------------------------------------------------------- drop sync */
export function startDrop(setId: string, bpm = 128, durationMs = 20000) {
  world.set((w) => log({ ...w, drop: { setId, startAt: Date.now() + 2500, durationMs, bpm } }, 'drop_started', undefined, { set: setId }))
}
export function stopDrop() {
  world.set((w) => ({ ...w, drop: null }))
}
export function catchDrop(userId: string, setId: string, time: string) {
  world.set((w) => {
    if (w.drops.some((d) => d.user === userId && d.setId === setId)) return w
    return log({ ...w, drops: [{ id: uid('d'), user: userId, setId, festTime: time, at: Date.now() }, ...w.drops] }, 'drop_caught', userId, { set: setId })
  })
}
export function addClip(userId: string, clip: Omit<Clip, 'id' | 'by' | 'at'>) {
  world.set((w) => log({ ...w, rolls: { ...w.rolls, [userId]: [{ ...clip, id: uid('c'), by: userId, at: Date.now() }, ...(w.rolls[userId] ?? [])].slice(0, 14) } }, clip.kind === 'drop' ? 'drop_shutter' : 'clip_added', userId))
}

/* ------------------------------------------------------------ reels */
export function saveReel(r: Omit<Reel, 'id' | 'at' | 'shares' | 'event'>): Reel {
  const reel: Reel = { ...r, id: uid('r'), at: Date.now(), shares: 0, event: world.get().eventId }
  world.set((w) => log({ ...w, reels: [reel, ...w.reels] }, 'reel_created', r.by, { artist: r.artist }))
  return reel
}
export function shareReel(id: string, by: string, channel: string) {
  world.set((w) => log({ ...w, reels: w.reels.map((r) => (r.id === id ? { ...r, shares: r.shares + 1 } : r)) }, 'reel_shared', by, { channel }))
}
export function presaleClick(userId: string) {
  world.set((w) => log({ ...w, presale: [{ user: userId, at: Date.now(), event: w.eventId }, ...w.presale] }, 'presale_click', userId))
}

/* ------------------------------------------------------------ twin */
export function computeTwin(me: User, w: World = world.get()) {
  const e = ev(w)
  const evIds = new Set(e.artists.map((a) => a.id))
  const mine = me.likes.filter((a) => evIds.has(a))
  const cands = allPeople(w).filter((p) => p.id !== me.id && sameBand(me, p))
  let best: { p: User; shared: string[]; score: number } | null = null
  for (const p of cands) {
    const theirs = p.likes.filter((a) => evIds.has(a))
    const shared = theirs.filter((a) => mine.includes(a))
    const union = new Set([...theirs, ...mine]).size || 1
    const score = shared.length / union + hash(me.id + p.id) * 0.05
    if (!best || score > best.score) best = { p, shared, score }
  }
  if (!best) return null
  const gifts = best.p.likes.filter((a) => evIds.has(a) && !mine.includes(a) && !me.passes.includes(a))
  // Gift: a song the twin picked that you didn't; fallback to their closest-genre pick from the line-up
  const fallback = e.artists.filter((a) => !mine.includes(a.id)).sort((a, b) => hash(best!.p.id + a.id) - hash(best!.p.id + b.id))[0]?.id
  const giftArtist = artistById(gifts[0] ?? fallback ?? '')
  const sharedSet = e.sets.find((s) => best!.shared.includes(s.artist) && toMin(s.end) > festNow(w)) ?? e.sets.find((s) => best!.shared.includes(s.artist))
  return {
    twin: best.p,
    shared: best.shared,
    score: Math.round(Math.min(0.96, 0.62 + best.score * 0.5) * 100),
    gift: giftArtist ? { artist: giftArtist.id, song: giftArtist.songs[0] ?? 'Live set' } : undefined,
    sharedSet,
  }
}
export function saveTwin(meId: string, twinId: string, gift?: { artist: string; song: string }, sharedSet?: string) {
  world.set((w) => log({ ...w, twins: { ...w.twins, [meId]: { twinId, gift, sharedSet, at: Date.now() } } }, 'twin_revealed', meId, { twin: twinId }))
}

/* ------------------------------------------------------------ admin */
export function setClock(festHHMM: string, speed?: number) {
  world.set((w) => ({ ...w, clock: { festMin: toMin(festHHMM), realAt: Date.now(), speed: speed ?? w.clock.speed } }))
}
export function setSpeed(speed: number) {
  world.set((w) => ({ ...w, clock: { festMin: nowMin(w.clock), realAt: Date.now(), speed } }))
}
export function setEvent(id: EventId) {
  world.set((w) => log({ ...w, eventId: id, drop: null }, 'event_switched', undefined, { event: id }))
}
export function resetDemo() {
  world.reset()
  device.reset()
  Object.keys(localStorage)
    .filter((k) => k.startsWith('crew:'))
    .forEach((k) => localStorage.removeItem(k))
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
}

/* ------------------------------------------------------------------ feed */
/** Post a short public note to the feed, optionally tied to a set. Callers run Guardian first. */
export function addShout(userId: string, text: string, setId?: string): Shout | null {
  let out: Shout | null = null
  world.set((w) => {
    if (!w.users[userId]) return w
    out = { id: uid('sh'), user: userId, setId, text: text.trim().slice(0, 140), at: Date.now(), event: w.eventId }
    return log({ ...w, shouts: [out, ...(w.shouts ?? [])].slice(0, 200) }, 'shout', userId, { set: setId })
  })
  return out
}
/** Toggle a user on a feed card ("Me too", solo group, poll option). `exclusivePrefix` makes it single-choice across keys with that prefix. */
export function toggleJoin(key: string, userId: string, exclusivePrefix?: string) {
  world.set((w) => {
    const joins: Record<string, string[]> = { ...(w.joins ?? {}) }
    const had = (joins[key] ?? []).includes(userId)
    if (exclusivePrefix) for (const k of Object.keys(joins)) if (k.startsWith(exclusivePrefix)) joins[k] = joins[k].filter((x) => x !== userId)
    joins[key] = had ? (joins[key] ?? []).filter((x) => x !== userId) : [...(joins[key] ?? []).filter((x) => x !== userId), userId]
    return log({ ...w, joins }, had ? 'feed_leave' : 'feed_join', userId, { key })
  })
}

/* ----------------------------------------------------------------- waves */
/**
 * People who waved at you and are still waiting. A wave is only a request: there is no
 * match, so nothing they write can reach you until you wave back (see `swipePerson`).
 * Declining is silent ("pass"). The seeded profiles never act on their own, so for the
 * demo up to two of them with a strong overlap count as having waved first.
 */
export function incomingWaves(me: User, w: World = world.get()): User[] {
  const mine = w.swipes[me.id] ?? {}
  const evIds = new Set(EVENTS[w.eventId].artists.map((a) => a.id))
  const likes = me.likes.filter((a) => evIds.has(a))
  const open = (p: User) => p.id !== me.id && !mine[p.id] && canConnect(me, p, w) && allowedBy(wavePolicyOf(me), p, me, w) && !DEMO_WAVE_POLICY[p.id] && !w.matches.some((m) => (m.a === me.id && m.b === p.id) || (m.b === me.id && m.a === p.id))
  const real = Object.values(w.users).filter((p) => open(p) && w.swipes[p.id]?.[me.id] === 'like')
  const seeded = Object.values(BOTS)
    .filter((p) => open(p) && p.likes.filter((a) => likes.includes(a)).length >= 2 && hash(p.id + me.id + 'wave') > 0.72)
    .slice(0, 2)
  return [...real, ...seeded]
}

/* ----------------------------------------------------------- wave policy */
/** Two seeded profiles carry a stricter setting, so the demo shows what a sender sees. */
const DEMO_WAVE_POLICY: Record<string, WavePolicy> = { p9: 'feed', p13: 'met' }
export const wavePolicyOf = (u?: User): WavePolicy => (u ? u.waves ?? DEMO_WAVE_POLICY[u.id] ?? 'sets' : 'sets')
export function setWavePolicy(userId: string, policy: WavePolicy) {
  world.set((w) => {
    const u = w.users[userId]
    if (!u) return w
    return log({ ...w, users: { ...w.users, [userId]: { ...u, waves: policy } } }, 'wave_policy', userId, { policy })
  })
}
/** Have these two answered each other in the feed? One said "Me too" on the other's note, or both joined the same solo group. */
export function sharedFeed(a: string, b: string, w: World = world.get()) {
  for (const [key, ids] of Object.entries(w.joins ?? {})) {
    if (key.startsWith('solo:')) {
      if (ids.includes(a) && ids.includes(b)) return true
      continue
    }
    if (!key.startsWith('shout:')) continue
    const author = key.startsWith('shout:bot:') ? key.split(':')[2] : (w.shouts ?? []).find((s) => 'shout:' + s.id === key)?.user
    if ((author === a && ids.includes(b)) || (author === b && ids.includes(a))) return true
  }
  return false
}
function allowedBy(policy: WavePolicy, sender: User, target: User, w: World) {
  if (policy === 'nobody') return false
  if (policy === 'met') return metInPerson(sender.id, target.id, w)
  if (policy === 'feed') return sharedFeed(sender.id, target.id, w) || metInPerson(sender.id, target.id, w)
  return true
}
/** May `sender` wave at `target`? Age rules first, then the target's own setting. Answering a wave you received is always allowed. */
export function canWave(sender?: User, target?: User, w: World = world.get()) {
  if (!sender || !target || !canConnect(sender, target, w)) return false
  if (w.swipes[target.id]?.[sender.id] === 'like') return true
  return allowedBy(wavePolicyOf(target), sender, target, w)
}
