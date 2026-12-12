import { allPeople, artistById, canConnect, festNow, getUser, hash, matchesOf, type User, type World } from '../lib/store'
import { EVENTS, type FestEvent, type SetSlot } from '../data/catalog'
import { toMin } from '../lib/clock'
import type { useT } from '../lib/i18n'

/**
 * Feed data shared by the Meet tab and the radar: who you are allowed to see, and the
 * short notes ("shouts") they have left about a set. Real notes come from the shared
 * store; the seeded demo profiles get one scripted note each so the feed is never empty.
 */

export interface ShoutItem {
  key: string // also the key under which "Me too" taps are stored in world.joins
  user: User
  set?: SetSlot
  text: string
  mins: number
  base: number // "me too" from the wider crowd, on top of the people you can see
}

function nextSetFor(p: Pick<User, 'likes'>, e: FestEvent, now: number, prefer: string[]) {
  const up = e.sets.filter((s) => p.likes.includes(s.artist) && toMin(s.end) > now).sort((a, b) => toMin(a.start) - toMin(b.start))
  return up.find((s) => prefer.includes(s.artist)) ?? up[0]
}

export function buildFeed(me: User, w: World, t: ReturnType<typeof useT>) {
  const e = EVENTS[w.eventId]
  const now = festNow(w)
  const matches = matchesOf(me.id, w)
  const matched = (id: string) => matches.some((m) => m.a === id || m.b === id)
  const evArtists = new Set(e.artists.map((a) => a.id))
  const myLikes = me.likes.filter((a) => evArtists.has(a))
  const mySets = e.sets.filter((s) => myLikes.includes(s.artist) && toMin(s.end) > now).sort((a, b) => toMin(a.start) - toMin(b.start))

  // Everyone you are allowed to see (age rules live in `canConnect`), closest taste first.
  const pool = allPeople(w)
    .filter((p) => p.id !== me.id && canConnect(me, p, w))
    .map((p) => ({ p, shared: p.likes.filter((a) => myLikes.includes(a)) }))
    .filter((x) => x.shared.length > 0 || matched(x.p.id) || !x.p.bot)
    .sort((a, b) => b.shared.length + hash(me.id + b.p.id) * 0.5 - (a.shared.length + hash(me.id + a.p.id) * 0.5))
  const goingTo = (artistId: string) => pool.filter((x) => x.p.likes.includes(artistId)).map((x) => x.p)

  const seeded: ShoutItem[] = pool
    .filter((x) => x.p.bot)
    .slice(0, 9)
    .map(({ p, shared }): ShoutItem | null => {
      const set = nextSetFor(p, e, now, shared)
      if (!set) return null
      const a = artistById(set.artist)?.name ?? ''
      // Demo notes for the seeded profiles, always about the set they are tagged with.
      const lines = [
        t(`Going to ${a} on my own. Anyone else?`, `Merg la ${a} pe cont propriu. Mai e cineva?`),
        t(`${a} from the front left. Who’s in?`, `${a} din față-stânga. Cine vine?`),
        t(`First time seeing ${a} live. Where’s the best spot?`, `Prima dată la ${a} live. Care e cel mai bun loc?`),
        t(`My friends went to another stage. Anyone want company at ${a}?`, `Prietenii mei au plecat la altă scenă. Vrea cineva companie la ${a}?`),
        t(`Meeting at the totem before ${a} if you want to walk in together.`, `Ne vedem la totem înainte de ${a}, dacă vrei să intrăm împreună.`),
      ]
      const text = p.crew
        ? t(`We’re ${p.crew.size}, ${p.crew.name}. At ${a} from the start, come say hi.`, `Suntem ${p.crew.size}, ${p.crew.name}. La ${a} de la început, veniți să ne salutați.`)
        : lines[Math.floor(hash(p.id + 'line') * lines.length)]
      return { key: `shout:bot:${p.id}:${set.id}`, user: p, set, text, mins: 2 + Math.floor(hash(p.id + 'ago') * 50), base: Math.floor(hash(p.id + 'metoo') * 9) }
    })
    .filter((x): x is ShoutItem => !!x)

  const real: ShoutItem[] = (w.shouts ?? [])
    .filter((s) => s.event === w.eventId)
    .map((s): ShoutItem | null => {
      const u = getUser(s.user, w)
      if (!u || (u.id !== me.id && !canConnect(me, u, w))) return null
      return { key: `shout:${s.id}`, user: u, set: e.sets.find((x) => x.id === s.setId), text: s.text, mins: Math.max(0, Math.floor((Date.now() - s.at) / 60000)), base: 0 }
    })
    .filter((x): x is ShoutItem => !!x)

  const shouts = [...real, ...seeded].sort((a, b) => a.mins - b.mins)
  return { pool, goingTo, shouts, myLikes, mySets }
}
