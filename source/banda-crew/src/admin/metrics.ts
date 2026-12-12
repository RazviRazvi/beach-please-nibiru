import { EVENTS, type EventId } from '../data/catalog'
import { hash, type World, type FlagCategory } from '../lib/store'

/**
 * Admin metrics = festival-scale baseline (synthetic, deterministic: what the
 * production warehouse would return) + live demo activity from the realtime store,
 * so every action on the demo phones moves the dashboard.
 */
export const ATTENDANCE: Record<EventId, number> = { bp27: 52000, nb27: 18500 }

const count = (w: World, type: string, ev?: EventId) => w.log.filter((l) => l.type === type && (!ev || !l.meta?.event || l.meta.event === ev)).length

export function kpis(w: World) {
  const ev = w.eventId
  const base = ATTENDANCE[ev]
  const live = {
    signins: count(w, 'wristband_signin'),
    matches: count(w, 'match'),
    met: count(w, 'met_for_real'),
    crews: count(w, 'crew_formed'),
    reels: count(w, 'reel_created'),
    packs: count(w, 'pack_opened'),
    drops: count(w, 'drop_caught'),
    flags: w.flags.length,
    meetups: count(w, 'meetup_created'),
    meetupsDone: count(w, 'meetup_completed'),
    presale: w.presale.length,
    stamps: count(w, 'passport_stamp'),
    shares: w.reels.reduce((a, r) => a + r.shares, 0),
    messages: count(w, 'message'),
  }
  const activated = Math.round(base * 0.61) + live.signins
  return {
    attendance: base,
    activated,
    activationRate: activated / base,
    dau: Math.round(activated * 0.83) + live.signins,
    swipesArtists: Math.round(activated * 11.4) + count(w, 'artist_like') + count(w, 'artist_pass'),
    twins: Math.round(activated * 0.87) + count(w, 'twin_revealed'),
    matches: Math.round(activated * 1.7) + live.matches,
    messages: Math.round(activated * 9.2) + live.messages,
    meetups: Math.round(activated * 0.42) + live.meetups,
    meetupsDone: Math.round(activated * 0.29) + live.meetupsDone,
    metForReal: Math.round(activated * 0.88) + live.met,
    crews: Math.round(activated * 0.19) + live.crews,
    avgCrew: 3.8,
    packs: Math.round(activated * 1.6) + live.packs,
    trades: Math.round(activated * 0.71) + count(w, 'card_trade'),
    setsComplete: Math.round(activated * 0.11) + count(w, 'stage_set_complete'),
    perksRedeemed: Math.round(activated * 0.07) + count(w, 'perk_redeemed'),
    drops: Math.round(activated * 2.3) + live.drops,
    reels: Math.round(activated * 0.24) + live.reels,
    reelShares: Math.round(activated * 0.24 * 2.6) + live.shares,
    presale: Math.round(activated * 0.083) + live.presale,
    stamps: Math.round(activated * 3.1) + live.stamps,
    flags: Math.round(activated * 0.0031) + live.flags,
    soloShare: 0.37,
    live,
  }
}

export function funnel(w: World) {
  const k = kpis(w)
  return [
    { step: 'Wristband scan', v: k.activated },
    { step: '5 artists swiped', v: Math.round(k.activated * 0.91) },
    { step: 'Twin revealed', v: k.twins },
    { step: 'First match', v: Math.round(k.activated * 0.58) },
    { step: 'Meetup planned', v: k.meetups },
    { step: 'Met for real', v: k.meetupsDone },
    { step: 'Crew Reel', v: k.reels },
    { step: 'Presale', v: k.presale },
  ]
}

/** Activity per festival hour (18:00 → 03:00). */
export function hourly(w: World) {
  const hours = ['18', '19', '20', '21', '22', '23', '00', '01', '02', '03']
  const live = w.log.length
  return hours.map((h, i) => {
    const curve = Math.sin(((i + 0.5) / hours.length) * Math.PI) ** 1.4
    const n = (s: string) => 0.85 + hash(w.eventId + h + s) * 0.3
    return {
      hour: h + ':00',
      active: Math.round(ATTENDANCE[w.eventId] * 0.55 * curve * n('a')) + (i === 5 ? live : 0),
      matches: Math.round(ATTENDANCE[w.eventId] * 0.09 * curve * n('m')),
      met: Math.round(ATTENDANCE[w.eventId] * 0.05 * curve ** 1.2 * n('t')),
      drops: Math.round(ATTENDANCE[w.eventId] * 0.12 * (i >= 4 && i <= 7 ? 1 : 0.35) * n('d')),
    }
  })
}

export function featureAdoption(w: World) {
  const k = kpis(w)
  return [
    { f: 'Artist swipe', pct: 0.91 },
    { f: 'Twin Reveal', pct: k.twins / k.activated },
    { f: 'People / matches', pct: 0.58 },
    { f: 'Lineup Packs', pct: 0.74 },
    { f: 'Handshake', pct: 0.63 },
    { f: 'Drop Sync', pct: 0.67 },
    { f: 'Meet at the Light', pct: 0.31 },
    { f: 'Crew Reel', pct: k.reels / k.activated },
    { f: 'Season Passport', pct: w.eventId === 'nb27' ? 0.46 : 0.12 },
    { f: 'Dedicație (Labs)', pct: 0.04 },
  ].map((x) => ({ ...x, pct: Math.min(0.99, x.pct) }))
}

export function setPopularity(w: World) {
  const e = EVENTS[w.eventId]
  const likes: Record<string, number> = {}
  Object.values(w.users).forEach((u) => u.likes.forEach((a) => (likes[a] = (likes[a] ?? 0) + 1)))
  return e.sets
    .map((s) => {
      const a = e.artists.find((x) => x.id === s.artist)!
      const going = Math.round(ATTENDANCE[w.eventId] * (a.rare ? 0.52 : 0.22) * (0.8 + hash(s.id) * 0.4)) + (likes[a.id] ?? 0)
      const caught = Math.round(going * (0.38 + hash(s.id + 'c') * 0.25)) + w.drops.filter((d) => d.setId === s.id).length
      return { name: a.name, stage: e.stages.find((x) => x.id === s.stage)!.short, going, caught, start: s.start }
    })
    .sort((a, b) => b.going - a.going)
}

export function totemStats(w: World) {
  const e = EVENTS[w.eventId]
  return e.totems.map((t) => {
    const live = w.totemCheckins.filter((c) => c.totem === t.id && c.event === w.eventId).length
    const mu = w.meetups.filter((m) => m.totem === t.id).length
    const base = Math.round(ATTENDANCE[w.eventId] * 0.012 * (t.staffed ? 1.4 : 0.7) * (0.7 + hash('tot' + t.id + w.eventId) * 0.6))
    return { id: t.id, name: t.name.replace(' Totem', ''), sponsor: t.sponsor ?? '-', staffed: t.staffed, checkins: base + live, meetups: Math.round(base * 0.62) + mu, impressions: Math.round((base + live) * 14.5) }
  })
}

export const FLAG_LABEL: Record<FlagCategory, string> = {
  private_meetup: 'Private meetup push',
  secrecy: 'Secrecy request',
  age_probe: 'Age probing',
  off_platform: 'Move off-platform',
  pressure: 'Pressure / coercion',
  substances: 'Substances',
  images: 'Image request',
  age_gap: 'Large age gap',
}

export function safety(w: World) {
  const k = kpis(w)
  const cats: Record<string, number> = {}
  const baseDist: Record<FlagCategory, number> = { private_meetup: 0.34, off_platform: 0.21, pressure: 0.14, secrecy: 0.09, age_probe: 0.08, substances: 0.07, images: 0.05, age_gap: 0.02 }
  const baseTotal = k.flags - w.flags.length
  ;(Object.keys(baseDist) as FlagCategory[]).forEach((c) => (cats[c] = Math.round(baseTotal * baseDist[c])))
  w.flags.forEach((f) => f.categories.forEach((c) => (cats[c] = (cats[c] ?? 0) + 1)))
  const live = w.flags
  const accepted = live.filter((f) => f.nudgeAccepted).length
  return {
    total: k.flags,
    byCat: Object.entries(cats)
      .map(([c, v]) => ({ cat: FLAG_LABEL[c as FlagCategory] ?? c, v }))
      .sort((a, b) => b.v - a.v),
    nudgeAcceptance: live.length ? (accepted + 61) / (live.length + 100) : 0.61,
    held: Math.round(baseTotal * 0.18) + live.filter((f) => f.action === 'held').length,
    blockedCrossAge: Math.round(ATTENDANCE[w.eventId] * 0.0021) + count(w, 'handshake_blocked_age') + count(w, 'chat_blocked_age'),
    medianLatency: 64,
    minorsActive: Math.round(k.activated * 0.14) + Object.values(w.users).filter((u) => u.band === 'minor').length,
  }
}
