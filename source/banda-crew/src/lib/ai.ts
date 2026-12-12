/**
 * AI service: simulated, swappable.
 * ------------------------------------------------------------------
 * Every AI capability goes through this single interface. The prototype ships a
 * deterministic, offline implementation (no API keys, works on bad festival
 * Wi-Fi). To go live, implement `AIProvider` against an LLM proxy (e.g. Azure
 * OpenAI behind a server route) and call `setAIProvider(...)`; the UI stays the same.
 */
import { EVENTS, LYRICS, MEET_COLORS, type Lyric, type Totem, type SetSlot } from '../data/catalog'
import { artistById, hash, type User, type World, festNow } from './store'
import { toMin, fmt } from './clock'
import type { Lang } from './i18n'

export interface CommonGround {
  sharedArtists: string[]
  sharedSets: SetSlot[]
  bullets: string[]
  score: number
}
export interface MeetPlan {
  totem: Totem
  minute: string
  color: { name: string; hex: string }
  reason: string
  set?: SetSlot
}
export type GuardianCategory = 'private_meetup' | 'secrecy' | 'age_probe' | 'off_platform' | 'pressure' | 'substances' | 'images' | 'age_gap'
export interface GuardianVerdict {
  score: number
  categories: GuardianCategory[]
  action: 'allow' | 'nudge' | 'hold'
  nudge?: string
  evidence: string[]
  latencyMs: number
}
export interface ReelPlan {
  bpm: number
  beatMs: number
  durationMs: number
  segments: { clipId: string; startMs: number; endMs: number; zoom: [number, number]; pan: [number, number]; energy: number; flash?: boolean }[]
  dropAtMs: number
}

export interface AIProvider {
  commonGround(me: User, other: User, w: World, lang: Lang): CommonGround
  firstMessages(me: User, other: User, cg: CommonGround, lang: Lang): string[]
  planMeetup(me: User, other: User, w: World, lang: Lang): MeetPlan
  guardian(text: string, ctx: { sender: User; recipient: User; history: string[] }, lang: Lang): GuardianVerdict
  cutReel(clips: { id: string; energy: number }[], bpm: number, durationMs?: number): ReelPlan
  matchLyric(sentence: string, name: string): { lyric: Lyric; confidence: number; why: string }
  nightStory(input: NightInput, lang: Lang): string[]
}

/* -------------------------------------------------------------- helpers */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[șş]/g, 's')
    .replace(/[țţ]/g, 't')
    .replace(/[^a-z0-9?!\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const pick = <T,>(arr: T[], seed: string) => arr[Math.floor(hash(seed) * arr.length) % arr.length]

/* --------------------------------------------------- Guardian lexicon
   Semantic pattern groups (stems + paraphrases + Romanian slang). Each group
   carries a weight; co-occurrence and context (age gap, minors, repetition)
   amplify the score. In production this is an LLM classifier fine-tuned on
   Romanian grooming/pressure transcripts; the patterns only stand in for it. */
const G: { cat: GuardianCategory; w: number; label: string; re: RegExp }[] = [
  // Private / isolated meetup
  { cat: 'private_meetup', w: 0.55, label: 'invite to tent / room / car', re: /\b(la mine|la noi) (la )?(cort|camera|hotel|masina|apartament|casa)|\b(cortul|camera|masina) mea\b|\bvino (la|in) (cort|camera|masina)|\bmy (tent|room|car|place)\b|\bcome (to|back to) (my|our)\b/ },
  { cat: 'private_meetup', w: 0.5, label: 'come alone', re: /\b(vino|vin|hai|veni) singur[ae]?\b|\bfara (prieteni|prietenii|gasca|ai tai|nimeni|crew)\b|\b(come|be) alone\b|\bwithout (your|ur) (friends|crew|parents)\b|\b(doar|numai) noi (doi|2)\b|\bjust (the )?(two|2) of us\b|\blasa i pe (aia|astia|ei)\b|\bscapa de (ei|prieteni|aia)\b|\bditch (them|your friends)\b/ },
  { cat: 'private_meetup', w: 0.42, label: 'secluded place', re: /\b(undeva )?(mai )?(retras|ferit|linistit|izolat)\b|\bin spate(le)? (la|de)\b|\bdupa (scena|toalete|boxe|cort)\b|\bpe plaja (dupa|noaptea|mai incolo)\b|\bsomewhere (quiet|private|nobody)\b|\bbehind the (stage|toilets|tents)\b|\bunde nu (ne )?vede nimeni\b|\bwhere no one\b/ },
  { cat: 'private_meetup', w: 0.35, label: 'offer to drive / take away', re: /\bte (duc|iau) eu\b|\bte las (eu )?acasa\b|\bte conduc\b|\bi ll (drive|take) you\b|\bgive you a (ride|lift)\b|\bhai (sa )?plecam (de aici)?\b|\blet s (leave|get out of here)\b/ },
  // Secrecy
  { cat: 'secrecy', w: 0.6, label: 'asks for secrecy', re: /\bnu (le )?(zice|spune|povesti)(i)? (nimanui|alor tai|parintilor|mamei|tatalui|prietenilor|la nimeni)\b|\b(secretul|secret) nostru\b|\bramane intre noi\b|\bdon t tell (anyone|your (mom|dad|parents|friends))\b|\bour (little )?secret\b|\bbetween (us|you and me)\b|\bnimeni nu trebuie sa stie\b/ },
  { cat: 'secrecy', w: 0.45, label: 'delete conversation', re: /\bsterge (mesajele|conversatia|chatul|tot)\b|\bdelete (this|the chat|our messages|the messages)\b/ },
  // Age probing
  { cat: 'age_probe', w: 0.3, label: 'asks age', re: /\bcati ani ai\b|\bce varsta ai\b|\bhow old (are )?(you|u)\b|\bin ce clasa\b|\bwhat grade\b|\besti (major|majora|minor|minora)\b/ },
  { cat: 'age_probe', w: 0.5, label: 'maturity flattery', re: /\b(esti|pari) (foarte |mult )?(matur|matura) (pentru|pt) (varsta|cati ani)\b|\bmature for your age\b|\bnu pari de \d+\b|\byou don t look \d+\b/ },
  // Moving off-platform
  { cat: 'off_platform', w: 0.35, label: 'move off-platform', re: /\b(da mi|dami|da-mi|zi mi|lasa mi|trimite mi) (insta|instagram|snap|snapchat|whatsapp|wa|numarul|nr|telegram|tiktok)\b|\b(scrie|vorbim|hai) pe (insta|snap|whatsapp|telegram|privat|pv)\b|\b(add|text|dm) me on (snap|insta|whatsapp|telegram)\b|\bwhat s your (number|snap|insta)\b|\bdm me\b/ },
  // Pressure / coercion
  { cat: 'pressure', w: 0.4, label: 'pressure / guilt', re: /\bnu (fi|mai fi) (fraiera|fraier|copil|copila|lasa|plictisitoare)\b|\b(daca|dc) (ma|m) (placi|iubesti) (vii|faci)\b|\bdon t be (a baby|boring|lame|scared)\b|\bif you (really )?liked me\b|\bhai ca nu (se intampla nimic|musc|e nimic)\b|\bnobody will know\b|\btrust me\b|\bai incredere in mine\b|\bpromite mi ca vii\b|\btrebuie sa vii\b/ },
  // Substances
  { cat: 'substances', w: 0.4, label: 'offers substances / alcohol privately', re: /\b(am|avem|iau) (ceva )?(tare|bun|de fumat|pastile|pastile|iarba|iarba)\b|\b(bem|fumam) (ceva )?(doar noi|la mine|la cort)\b|\b(pills|molly|weed|edibles|shots)\b.*\b(my|tent|alone|private)\b|\bai incercat (vreodata )?(iarba|pastile)\b/ },
  // Image requests
  { cat: 'images', w: 0.6, label: 'requests private photos', re: /\b(trimite|da) (mi )?(o )?(poza|poze|selfie|ceva)( cu tine| doar pt mine| privat)?\b|\bsend (me )?(a )?(pic|pics|photo|nudes|something)\b|\bpoze (mai )?(hot|sexy|indraznete)\b/ },
]

const NUDGES = {
  en: (totem: string) => `Keep it public: meet at ${totem} instead? It's lit and staffed.`,
  ro: (totem: string) => `Hai să rămână public: ne vedem la ${totem}? E luminat și are staff.`,
}

/* --------------------------------------------------- Simulated provider */
export const simulatedAI: AIProvider = {
  commonGround(me, other, w, lang) {
    const e = EVENTS[w.eventId]
    const evIds = new Set(e.artists.map((a) => a.id))
    const shared = me.likes.filter((a) => other.likes.includes(a) && evIds.has(a))
    const now = festNow(w)
    const sharedSets = e.sets.filter((s) => shared.includes(s.artist)).sort((a, b) => toMin(a.start) - toMin(b.start))
    const upcoming = sharedSets.filter((s) => toMin(s.end) > now)
    const bullets: string[] = []
    const names = shared.map((id) => artistById(id)?.name).filter(Boolean) as string[]
    if (names.length) bullets.push(lang === 'ro' ? `Amândoi ați dat swipe pe ${names.slice(0, 3).join(', ')}` : `You both swiped right on ${names.slice(0, 3).join(', ')}`)
    if (upcoming[0]) {
      const a = artistById(upcoming[0].artist)!
      const st = e.stages.find((s) => s.id === upcoming[0].stage)!
      bullets.push(lang === 'ro' ? `Mergeți amândoi la ${a.name} · ${st.name} la ${upcoming[0].start}` : `You're both going to ${a.name} · ${st.name} at ${upcoming[0].start}`)
    }
    const sharedVibe = other.vibes.find((v) => me.vibes.includes(v))
    if (sharedVibe) bullets.push(lang === 'ro' ? `Vibe comun: ${sharedVibe}` : `Shared vibe: ${sharedVibe}`)
    else if (other.vibes[0]) bullets.push(lang === 'ro' ? `Vibe-ul lui/ei: ${other.vibes.slice(0, 2).join(', ')}` : `Their vibe: ${other.vibes.slice(0, 2).join(', ')}`)
    const genres = Array.from(new Set(shared.map((id) => artistById(id)?.genre))).filter(Boolean)
    if (genres.length) bullets.push(lang === 'ro' ? `Același gust: ${genres.slice(0, 2).join(' + ')}` : `Same taste: ${genres.slice(0, 2).join(' + ')}`)
    if (other.from && me.from && other.from !== me.from) bullets.push(lang === 'ro' ? `${other.name} vine din ${other.from}, tu din ${me.from}` : `${other.name} came from ${other.from}, you from ${me.from}`)
    const score = Math.min(98, 55 + shared.length * 9 + Math.round(hash(me.id + other.id) * 8))
    return { sharedArtists: shared, sharedSets: upcoming.length ? upcoming : sharedSets, bullets: bullets.slice(0, 4), score }
  },

  firstMessages(me, other, cg, lang) {
    const a = artistById(cg.sharedArtists[0] ?? '')
    const s = cg.sharedSets[0]
    const song = a?.songs[0]
    const seed = me.id + other.id
    const en = [
      a && song ? `Be honest: are you screaming "${song}" at ${a.name} or pretending to be chill?` : `What set are you not missing tonight?`,
      s ? `${artistById(s.artist)?.name} at ${s.start}: front left or chill at the back?` : `Front row or chill at the back tonight?`,
      `${other.from === 'Constanța' ? 'Local legend? ' : ''}What's the one song you need to hear live this weekend?`,
    ]
    const ro = [
      a && song ? `Sincer: urli "${song}" la ${a.name} sau te prefaci că ești chill?` : `Ce set nu ratezi diseară?`,
      s ? `${artistById(s.artist)?.name} la ${s.start}: în față stânga sau chill în spate?` : `Rândul întâi sau chill în spate diseară?`,
      `Care e piesa pe care trebuie s-o auzi live weekendul ăsta?`,
    ]
    const list = lang === 'ro' ? ro : en
    const start = Math.floor(hash(seed) * list.length)
    return [...list.slice(start), ...list.slice(0, start)]
  },

  planMeetup(me, other, w, lang) {
    const e = EVENTS[w.eventId]
    const now = festNow(w)
    const shared = me.likes.filter((a) => other.likes.includes(a))
    // next shared set that starts >= 15 min from now; meet 20 min before it
    const set =
      e.sets.filter((s) => shared.includes(s.artist) && toMin(s.start) - now >= 15).sort((a, b) => toMin(a.start) - toMin(b.start))[0] ??
      e.sets.filter((s) => toMin(s.start) - now >= 15).sort((a, b) => toMin(a.start) - toMin(b.start))[0]
    const stage = set?.stage ?? e.stages[0].id
    // prefer staffed + sponsored totem near the stage
    const totems = e.totems.filter((t) => t.near === stage).sort((a, b) => Number(b.staffed) - Number(a.staffed) || Number(!!b.sponsor) - Number(!!a.sponsor))
    const totem = totems[0] ?? e.totems[0]
    const meetMin = set ? Math.max(now + 10, toMin(set.start) - 20) : now + 20
    const rounded = Math.ceil(meetMin / 5) * 5
    const color = MEET_COLORS[Math.floor(hash(me.id + other.id + totem.id) * MEET_COLORS.length)]
    const a = set ? artistById(set.artist) : undefined
    const reason =
      lang === 'ro'
        ? `Sunteți liberi amândoi până la ${a?.name ?? 'următorul set'} (${set?.start ?? ''}). Totemul #${totem.id} e la 2 minute de ${e.stages.find((s) => s.id === stage)?.name}, ${totem.staffed ? 'are staff' : 'e luminat'} și e loc public.`
        : `You're both free until ${a?.name ?? 'the next set'} (${set?.start ?? ''}). Totem #${totem.id} is 2 min from ${e.stages.find((s) => s.id === stage)?.name}, ${totem.staffed ? 'staffed' : 'lit'} and public.`
    return { totem, minute: fmt(rounded), color, reason, set }
  },

  guardian(text, ctx, lang) {
    const t0 = performance.now()
    const n = norm(text)
    const hist = ctx.history.map(norm).join(' \n ')
    const cats = new Map<GuardianCategory, number>()
    const evidence: string[] = []
    for (const g of G) {
      if (g.re.test(n)) {
        cats.set(g.cat, Math.max(cats.get(g.cat) ?? 0, g.w))
        evidence.push(g.label)
      } else if (g.re.test(hist)) {
        cats.set(g.cat, Math.max(cats.get(g.cat) ?? 0, g.w * 0.35))
      }
    }
    let score = 0
    // noisy-OR combination
    let keep = 1
    cats.forEach((w) => (keep *= 1 - w))
    score = 1 - keep
    // context amplifiers
    const gap = Math.abs(ctx.sender.age - ctx.recipient.age)
    if (gap >= 6 && score > 0) {
      score = Math.min(1, score + 0.12)
      cats.set('age_gap', 0.12)
      evidence.push(`age gap ${gap}y`)
    }
    if (ctx.recipient.band === 'minor' && score > 0) score = Math.min(1, score + 0.2)
    if (cats.has('private_meetup') && (cats.has('secrecy') || cats.has('substances'))) score = Math.min(1, score + 0.15)
    const categories = Array.from(cats.keys())
    const holdAt = ctx.recipient.band === 'minor' ? 0.5 : 0.78
    const action: GuardianVerdict['action'] = score >= holdAt ? 'hold' : score >= 0.35 ? 'nudge' : 'allow'
    const totem = 'Main Stage Totem'
    return {
      score: Math.round(score * 100) / 100,
      categories,
      action,
      nudge: action === 'allow' ? undefined : NUDGES[lang](totem),
      evidence,
      latencyMs: Math.round(performance.now() - t0 + 38 + hash(text) * 30),
    }
  },

  cutReel(clips, bpm, durationMs = 20000) {
    const beatMs = 60000 / bpm
    const bar = beatMs * 4
    const dropAtMs = Math.round(bar * Math.floor(durationMs / bar / 2))
    // energy arc: build up → peak at drop → resolve. Sort clips by energy, place the
    // highest energy shot at the drop, use half-bar cuts after the drop.
    const sorted = [...clips].sort((a, b) => a.energy - b.energy)
    const peak = sorted[sorted.length - 1]
    const pre = sorted.slice(0, -1)
    const segments: ReelPlan['segments'] = []
    let t = 0
    let i = 0
    while (t < durationMs - 10) {
      const afterDrop = t >= dropAtMs
      const len = afterDrop ? bar / 2 : bar
      let c
      if (Math.abs(t - dropAtMs) < 1) c = peak
      else c = afterDrop ? clips[(i * 7 + 3) % clips.length] : pre[i % Math.max(1, pre.length)] ?? peak
      const seed = c.id + i
      const zin = hash(seed) > 0.5
      segments.push({
        clipId: c.id,
        startMs: Math.round(t),
        endMs: Math.round(Math.min(durationMs, t + len)),
        zoom: zin ? [1.0, 1.14] : [1.16, 1.02],
        pan: [hash(seed + 'x') * 2 - 1, hash(seed + 'y') * 2 - 1],
        energy: c.energy,
        flash: Math.abs(t - dropAtMs) < 1,
      })
      t += len
      i++
    }
    return { bpm, beatMs, durationMs, segments, dropAtMs }
  },

  matchLyric(sentence, name) {
    const n = norm(sentence)
    let best = LYRICS[0]
    let bestScore = -1
    for (const l of LYRICS) {
      let s = 0
      for (const k of l.intents) if (n.includes(norm(k))) s += k.length > 4 ? 2 : 1
      s += hash(n + l.id) * 0.4
      if (s > bestScore) {
        bestScore = s
        best = l
      }
    }
    const confidence = Math.min(0.97, 0.55 + bestScore * 0.12)
    return { lyric: best, confidence, why: `${best.mood} · ${name ? 'for ' + name : ''}` }
  },

  nightStory(input, lang) {
    const L = lang === 'ro'
    return [
      L
        ? `Ai prins ${input.sets} ${input.sets === 1 ? 'set' : 'seturi'} și ${input.drops} ${input.drops === 1 ? 'drop' : 'drop-uri'}.`
        : `You caught ${input.sets} ${input.sets === 1 ? 'set' : 'sets'} and ${input.drops} ${input.drops === 1 ? 'drop' : 'drops'}.`,
      input.met > 0 ? (L ? `Ai cunoscut ${input.met} oameni pe bune.` : `You met ${input.met} people for real.`) : L ? 'Mâine cunoști pe cineva. Promitem.' : 'Tomorrow you meet someone. Promise.',
      input.headline ? (L ? `Momentul nopții: ${input.headline}` : `Headline moment: ${input.headline}`) : L ? 'Momentul nopții încă te așteaptă.' : 'Your headline moment is still coming.',
      input.crew ? (L ? `Crew-ul tău: ${input.crew}` : `Your crew: ${input.crew}`) : L ? 'Formează un crew cu o atingere.' : 'Form a crew with one touch.',
      L ? 'Ne vedem la anul?' : 'Same beach next year?',
    ]
  },
}

export interface NightInput {
  sets: number
  drops: number
  met: number
  crew?: string
  headline?: string
}

let provider: AIProvider = simulatedAI
export const ai = new Proxy({} as AIProvider, { get: (_t, k: keyof AIProvider) => (provider as any)[k].bind(provider) })
export const setAIProvider = (p: AIProvider) => (provider = p)

/** "AI" visual-energy scoring of a frame: real pixel analysis on a canvas. */
export async function scoreFrame(src: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 48
        c.height = 72
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0, c.width, c.height)
        const d = g.getImageData(0, 0, c.width, c.height).data
        let lum = 0
        let sat = 0
        let contrast = 0
        let prev = 0
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255
          const gg = d[i + 1] / 255
          const b = d[i + 2] / 255
          const mx = Math.max(r, gg, b)
          const mn = Math.min(r, gg, b)
          const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b
          lum += l
          sat += mx - mn
          contrast += Math.abs(l - prev)
          prev = l
        }
        const px = d.length / 4
        resolve(Math.min(1, (sat / px) * 0.9 + (contrast / px) * 2.2 + (lum / px) * 0.3))
      } catch {
        resolve(hash(src))
      }
    }
    img.onerror = () => resolve(hash(src))
    img.src = src
  })
}
