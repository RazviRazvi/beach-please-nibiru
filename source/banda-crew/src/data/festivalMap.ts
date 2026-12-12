/**
 * Festival map data model: categories, brand badges and descriptions for every point on the
 * official Beach, Please! map (Nibiru, Costinești). Positions come from public/map/poi.json,
 * produced by map/render_app_tiles.py together with the tile pyramid.
 */
export type Kind = 'stage' | 'music' | 'exp' | 'sport' | 'partner' | 'food' | 'cafe' | 'fashion' | 'fac'
export type Facility =
  | 'bar' | 'wc' | 'topup' | 'atm' | 'mai' | 'info' | 'deposit' | 'tickets' | 'checkin' | 'hospital' | 'sexshop' | 'vip' | 'entrance'
  | 'water' | 'lockers' | 'bus' | 'camping'

export interface RawPoint {
  kind: Kind
  marker: string
  name: string
  facility?: Facility
  m: [number, number] // metres, x east / y north, origin = centre of the site
  px: [number, number] // pixel on the full 8192 px map image
  desc?: { en: string; ro: string } // written per place (NIBIRU map); the BP map falls back to the texts below
}
export interface MapData {
  image: { width: number; height: number; tile: number; maxZoom: number; metresPerPx: number; variants: string[] }
  outline: [number, number][]
  entrances: { name: string; px: [number, number] }[]
  points: RawPoint[]
}
export interface Poi extends RawPoint {
  id: string
  cat: CatId
  tier: 1 | 2 | 3
}

export type CatId = 'stages' | 'experiences' | 'food' | 'bars' | 'fashion' | 'partners' | 'wc' | 'money' | 'services' | 'help' | 'vip'
export const CATS: { id: CatId; en: string; ro: string; color: string }[] = [
  { id: 'stages', en: 'Stages', ro: 'Scene', color: '#D21BE0' },
  { id: 'experiences', en: 'Experiences', ro: 'Experiențe', color: '#A855F7' },
  { id: 'food', en: 'Food', ro: 'Mâncare', color: '#FF8A00' },
  { id: 'bars', en: 'Bars & coffee', ro: 'Baruri & cafea', color: '#FF2D95' },
  { id: 'fashion', en: 'Fashion', ro: 'Fashion', color: '#2F7FD8' },
  { id: 'partners', en: 'Partners', ro: 'Parteneri', color: '#111111' },
  { id: 'wc', en: 'Toilets', ro: 'Toalete', color: '#1FA7A0' },
  { id: 'money', en: 'Top-up & ATM', ro: 'Top-up & ATM', color: '#00C853' },
  { id: 'services', en: 'Water, lockers & bus', ro: 'Apă, dulapuri & autobuz', color: '#38BDF8' },
  { id: 'help', en: 'Help & safety', ro: 'Ajutor & siguranță', color: '#FF3B3B' },
  { id: 'vip', en: 'VIP', ro: 'VIP', color: '#9B38D9' },
]

export function catOf(p: RawPoint): CatId {
  switch (p.kind) {
    case 'stage': case 'music': return 'stages'
    case 'exp': case 'sport': return 'experiences'
    case 'food': return 'food'
    case 'cafe': return 'bars'
    case 'fashion': return 'fashion'
    case 'partner': return 'partners'
  }
  switch (p.facility) {
    case 'bar': return 'bars'
    case 'wc': return 'wc'
    case 'topup': case 'atm': return 'money'
    case 'vip': return 'vip'
    case 'water': case 'lockers': case 'bus': case 'camping': return 'services'
    default: return 'help'
  }
}
function tierOf(p: RawPoint): 1 | 2 | 3 {
  if (p.kind === 'stage' || p.kind === 'music' || p.kind === 'exp' || p.kind === 'sport') return 1
  if (p.facility === 'hospital' || p.facility === 'entrance') return 1
  if (p.kind === 'partner' || p.facility === 'wc' || p.facility === 'bar' || p.facility === 'mai' || p.facility === 'info') return 2
  return 3
}
export function toPois(d: MapData): Poi[] {
  return d.points.map((p, i) => ({ ...p, id: `${p.kind}-${p.marker}-${i}`, cat: catOf(p), tier: tierOf(p) }))
}

/* ---------------------------------------------------------------- brand badges */
// Colours only (no official logo artwork): background, text.
const BRAND: Record<string, [string, string]> = {
  KFC: ['#E4002B', '#FFFFFF'], Dominos: ['#006491', '#FFFFFF'], 'Taco Bell': ['#702082', '#FFFFFF'],
  'Pizza Mafia': ['#111111', '#FFFFFF'], 'Burgr Factory': ['#111111', '#FFD400'], '5 To Go': ['#FFD100', '#111111'],
  Lotto: ['#0E8BD6', '#FFFFFF'], 'Sea You Noodles': ['#0EA5E9', '#FFFFFF'], Cartofisserie: ['#FACC15', '#111111'],
  'Pick Up Coffee': ['#4B2E1E', '#FFFFFF'], 'Galactic Popcorn': ['#7C3AED', '#FFFFFF'], 'Gold Baklava': ['#B8860B', '#FFFFFF'],
  Lidl: ['#0050AA', '#FFF000'], 'Lidl Store': ['#0050AA', '#FFF000'], 'Coca Cola': ['#F40009', '#FFFFFF'], BT: ['#0A3D91', '#FFFFFF'],
  eMAG: ['#005EB8', '#FFFFFF'], Essence: ['#F7A1C4', '#111111'], 'GLO Hilo Join the Circle': ['#1A1A1A', '#FFFFFF'],
  Sprite: ['#00A651', '#FFFFFF'], 'Bump App': ['#6D28D9', '#FFFFFF'], Henkel: ['#E1000F', '#FFFFFF'], Takis: ['#5B2C83', '#FFD400'],
  'ASAP Romania': ['#111111', '#FFFFFF'], Bumbu: ['#F97316', '#FFFFFF'], OPPO: ['#1BA784', '#FFFFFF'], Velo: ['#0B1F44', '#FFFFFF'],
  'Head & Shoulders + Old Spice': ['#0057B8', '#FFFFFF'], Jagermeister: ['#0B3D2E', '#F28C28'], Tuborg: ['#00843D', '#FFFFFF'],
  Hama: ['#E30613', '#FFFFFF'], 'Red Bull': ['#0B1C3F', '#E31B23'], Kent: ['#0A2240', '#FFFFFF'], Promotors: ['#111111', '#00FF00'],
}
const PALETTE = ['#E63946', '#F4A261', '#2A9D8F', '#E76F51', '#264653', '#8E44AD', '#D81B60', '#1E88E5', '#43A047', '#FB8C00', '#6D4C41', '#00897B', '#C2185B', '#5E35B1', '#F9A825', '#3949AB']
function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 7)) | 0
  return Math.abs(h)
}
export function brandColors(name: string): [string, string] {
  return BRAND[name] ?? [PALETTE[hash(name) % PALETTE.length], '#FFFFFF']
}
/** 2–5 character wordmark for the badge: "KFC", "LIDL", "RB", "5TOGO"… */
export function badgeText(name: string): string {
  const special: Record<string, string> = {
    'Red Bull': 'RB', 'Coca Cola': 'COLA', 'Head & Shoulders + Old Spice': 'H&S', 'GLO Hilo Join the Circle': 'GLO', 'Lidl Store': 'LIDL',
    '5 To Go': '5TOGO', 'ASAP Romania': 'ASAP', 'Bump App': 'BUMP', 'Taco Bell': 'TACO', 'Pick Up Coffee': 'PICK',
  }
  if (special[name]) return special[name]
  const clean = name.replace(/[^A-Za-zĂÂÎȘȚăâîșț0-9& ]/g, '').trim()
  if (clean.length <= 5) return clean.toUpperCase()
  const first = clean.split(' ')[0]
  if (first.length <= 6) return first.toUpperCase()
  return clean.split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
}

/* ---------------------------------------------------------------- descriptions */
type Txt = { en: string; ro: string }
const STAGE_TXT: Record<string, Txt> = {
  A: { ro: 'Scena principală a festivalului, cu catwalk în mijlocul publicului.', en: 'The main stage, with a catwalk into the crowd.' },
  B: { ro: 'Scena Essence, în nord-estul festivalului, aproape de plajă și de zona Lidl.', en: 'Essence Stage in the north-east of the site, close to the beach and the Lidl area.' },
  C: { ro: 'Nibiru Arena, a doua scenă mare, în sudul festivalului, lângă piața cu palmieri și zona Hype.', en: 'Nibiru Arena, the second big stage, in the south next to the palm plaza and the Hype area.' },
  D: { ro: 'The Fool: stand-up comedy într-un mic amfiteatru, lângă Nibiru Space Theatre.', en: 'The Fool: stand-up comedy in a small amphitheatre next to Nibiru Space Theatre.' },
}
const MUSIC_TXT: Record<string, Txt> = {
  Q: { ro: 'Eclipse Music Spot: spot muzical între standurile de mâncare din centru.', en: 'Eclipse Music Spot: music spot among the central food stalls.' },
  R: { ro: 'Domeniile Mitroi: spot muzical lângă Amusement Park.', en: 'Domeniile Mitroi: music spot next to the Amusement Park.' },
  S: { ro: 'The Bus: spot muzical în parcul de vest.', en: 'The Bus: music spot in the west park.' },
}
const EXP_TXT: Record<string, Txt> = {
  E: { ro: 'Hype Play: zona de joacă și activări din sud-estul festivalului.', en: 'Hype Play: games and activations in the south-east of the site.' },
  F: { ro: 'Amusement Park: carusele și atracții, chiar lângă intrarea principală.', en: 'Amusement Park: rides and attractions right by the main entrance.' },
  G: { ro: 'Dinner in the Sky: masă suspendată la înălțime, ridicată cu macaraua.', en: 'Dinner in the Sky: a dining table lifted high up by a crane.' },
  H: { ro: 'Ferris Wheel: roata panoramică, cu vedere peste tot festivalul.', en: 'Ferris Wheel: views over the whole festival.' },
  I: { ro: 'Nibiru Space Theatre: domul din centrul festivalului.', en: 'Nibiru Space Theatre: the dome in the centre of the site.' },
  J: { ro: 'Lidl Tower: turnul cu tiroliană peste parc.', en: 'Lidl Tower: a zip line tower over the park.' },
  K: { ro: 'Internet Cafe by Aryo Gaming: zonă de gaming.', en: 'Internet Cafe by Aryo Gaming: a gaming area.' },
  L: { ro: 'Soundwaves Tattoo: tatuaje pe loc.', en: 'Soundwaves Tattoo: tattoos on site.' },
  M: { ro: 'Afro Braids by Nazra: împletituri afro.', en: 'Afro Braids by Nazra: braiding on site.' },
}
const SPORT_TXT: Record<string, Txt> = {
  N: { ro: 'Teren de baschet by BT: joacă un meci între concerte.', en: 'Basketball court by BT: shoot hoops between sets.' },
  O: { ro: 'Terenuri de padel by Lidl.', en: 'Padel courts by Lidl.' },
  P: { ro: 'Roller Rink by Energy Games: patinoar cu role.', en: 'Roller Rink by Energy Games.' },
}
const FAC_TXT: Record<Facility, Txt & { title: Txt }> = {
  bar: { title: { ro: 'Bar', en: 'Bar' }, ro: 'Băuturi răcoritoare și alcoolice. Plata se face cu brățara cashless.', en: 'Soft drinks and alcohol. Pay with your cashless wristband.' },
  wc: { title: { ro: 'Toalete', en: 'Toilets' }, ro: 'Grup de toalete ecologice.', en: 'Block of portable toilets.' },
  topup: { title: { ro: 'Top-up', en: 'Top-up' }, ro: 'Încarci bani pe brățara cashless.', en: 'Load money onto your cashless wristband.' },
  atm: { title: { ro: 'ATM', en: 'ATM' }, ro: 'Bancomat.', en: 'Cash machine.' },
  mai: { title: { ro: 'Poliție (MAI)', en: 'Police (MAI)' }, ro: 'Punct al Ministerului de Interne. În caz de urgență sună la 112.', en: 'Police point. In an emergency call 112.' },
  info: { title: { ro: 'Info', en: 'Info' }, ro: 'Punct de informații pentru festivalieri.', en: 'Information point for festival-goers.' },
  deposit: { title: { ro: 'Returnare ambalaje', en: 'Deposit return' }, ro: 'Returnezi paharele și ambalajele cu garanție și primești banii înapoi.', en: 'Return cups and deposit packaging and get your deposit back.' },
  tickets: { title: { ro: 'Bilete', en: 'Tickets' }, ro: 'Casă de bilete.', en: 'Box office.' },
  checkin: { title: { ro: 'Check-in / Fast Lane', en: 'Check-in / Fast Lane' }, ro: 'Check-in la intrare, cu bandă rapidă.', en: 'Entrance check-in with a fast lane.' },
  hospital: { title: { ro: 'Spital', en: 'Hospital' }, ro: 'Spitalul de campanie al festivalului, pentru prim ajutor și urgențe medicale.', en: 'The festival field hospital, for first aid and medical emergencies.' },
  sexshop: { title: { ro: 'Love Beach', en: 'Love Beach' }, ro: 'Sex shop by Love Beach.', en: 'Sex shop by Love Beach.' },
  vip: { title: { ro: 'Zonă VIP', en: 'VIP area' }, ro: 'Zonă cu acces pe brățara VIP.', en: 'Access with a VIP wristband.' },
  water: { title: { ro: 'Punct de apă', en: 'Water point' }, ro: 'Umpli sticla gratis. Poziție aproximativă.', en: 'Refill your bottle for free. Position approximate.' },
  lockers: { title: { ro: 'Dulapuri', en: 'Lockers' }, ro: 'Lași lucrurile în siguranță. Poziție aproximativă.', en: 'Leave your things somewhere safe. Position approximate.' },
  bus: { title: { ro: 'Stație de autobuz', en: 'Bus station' }, ro: 'Dincolo de calea ferată, lângă intrarea principală. Poziție aproximativă.', en: 'Across the railway from the main entrance. Position approximate.' },
  camping: { title: { ro: 'Campingul oficial', en: 'Official camping' }, ro: 'La circa 200 m de intrarea principală.', en: 'About 200 m from the main entrance.' },
  entrance: { title: { ro: 'Intrare', en: 'Entrance' }, ro: 'Intrare în festival, cu Fast Lane.', en: 'Festival entrance with Fast Lane.' },
}

/** Signs the official NIBIRU map has only in Romanian; search finds both names. */
const NAME_EN: Record<string, string> = {
  'Poarta Acces': 'Entrance', 'Muzeul Planetelor': 'Planet Museum', 'Pista cu masinute': 'Bumper Cars', 'Roata Panoramică': 'Ferris Wheel', Pendul: 'Pendulum Ride', Scena: 'Small Stage', 'Florăria Dahlia': 'Dahlia Flowers',
}
export function title(p: Poi, lang: 'en' | 'ro'): string {
  if (lang === 'en' && NAME_EN[p.name]) return NAME_EN[p.name]
  if (p.kind === 'fac' && p.facility && !p.desc) return FAC_TXT[p.facility].title[lang]
  return p.name
}
export function kindLabel(p: Poi, lang: 'en' | 'ro'): string {
  const L: Record<Kind, Txt> = {
    stage: { ro: 'Scenă', en: 'Stage' }, music: { ro: 'Music spot', en: 'Music spot' }, exp: { ro: 'Experiență', en: 'Experience' },
    sport: { ro: 'Sport', en: 'Sport' }, partner: { ro: 'Partener', en: 'Partner' }, food: { ro: 'Mâncare', en: 'Food' },
    cafe: { ro: 'Cafenea / bar', en: 'Coffee / bar' }, fashion: { ro: 'Fashion', en: 'Fashion' }, fac: { ro: 'Facilitate', en: 'Facility' },
  }
  return L[p.kind][lang]
}
export function describe(p: Poi, lang: 'en' | 'ro'): string {
  const pick = (x?: Txt) => (x ? x[lang] : '')
  if (p.desc) return p.desc[lang]
  switch (p.kind) {
    case 'stage': return pick(STAGE_TXT[p.marker])
    case 'music': return pick(MUSIC_TXT[p.marker])
    case 'exp': return pick(EXP_TXT[p.marker])
    case 'sport': return pick(SPORT_TXT[p.marker])
    case 'food': return lang === 'ro' ? `Stand de mâncare ${p.name}. Plata se face cu brățara cashless.` : `${p.name} food stall. Pay with your cashless wristband.`
    case 'cafe': return lang === 'ro' ? `${p.name}: cafea, băuturi și gustări. Plata se face cu brățara cashless.` : `${p.name}: coffee, drinks and snacks. Pay with your cashless wristband.`
    case 'fashion': return lang === 'ro' ? `${p.name}: haine și accesorii, în zona de fashion din centrul festivalului.` : `${p.name}: clothes and accessories in the central fashion area.`
    case 'partner': return lang === 'ro' ? `Zona partenerului ${p.name}, partener oficial Beach, Please!` : `${p.name} area, official Beach, Please! partner.`
    case 'fac': return p.facility ? FAC_TXT[p.facility][lang] : ''
  }
}
/* ---------------------------------------------------------------- the rest of the app on this map */
/** Beach, Please! services the app links to and the official map has no mark for (positions from the app's own map data). */
const BP_SERVICES: [Facility, number, number][] = [
  ['water', -118, 70], ['water', 58, 62], ['lockers', -148, 215], ['lockers', 127, -260], ['bus', -265, 315], ['camping', 175, 348],
]
export const services = (festival: 'bp' | 'nb', toPx: (m: [number, number]) => [number, number]): RawPoint[] =>
  festival === 'nb' ? [] : BP_SERVICES.map(([facility, x, y]) => ({ kind: 'fac', marker: '', name: FAC_TXT[facility].title.en, facility, m: [x, y], px: toPx([x, y]) }))

/** An Under 18 band sees no bars, no alcohol or tobacco brands and no adult shop (the app's own rule everywhere else). */
const ADULT_ONLY = /j[aä]germeister|tuborg|kozel|ursus|velo|\bglo\b|kent|bumbu|domeniile|altos|cocktail|love beach/i
export const forMinors = (p: RawPoint) => !(p.facility === 'bar' || p.facility === 'sexshop' || ADULT_ONLY.test(p.name))

/** …and NIBIRU's Beer Garden is the Garden Hall there, as in the rest of the app. */
const hall = (x: string) => x.replace(/Beer Garden/g, 'Garden Hall')
export const minorWords = <T extends { name: string; desc?: { en: string; ro: string } }>(p: T): T => ({ ...p, name: hall(p.name), ...(p.desc ? { desc: { en: hall(p.desc.en), ro: hall(p.desc.ro) } } : {}) })

/** The app names places by the ids of its own data (stage_main, wheel, medical…). This finds the same place here. */
export function findPlace(id: string, pois: Poi[], festival: 'bp' | 'nb'): Poi | null {
  const nb = festival === 'nb'
  const fac = (f: Facility, x = 0, y = 0) => pois.filter((p) => p.facility === f).sort((a, b) => Math.hypot(a.m[0] - x, a.m[1] - y) - Math.hypot(b.m[0] - x, b.m[1] - y))[0]
  const by = (kind: Kind, marker: string) => pois.find((p) => p.kind === kind && p.marker === marker)
  const hit = ((): Poi | undefined => {
    switch (id) {
      case 'stage_main': case 'golden': return by('stage', nb ? 'B' : 'A')
      case 'stage_arena': case 'wc_arena': return id === 'wc_arena' && !nb ? fac('wc', 63, -134) : by('stage', 'C')
      case 'stage_essence': case 'beer': return nb ? by('exp', 'BG') : by('stage', 'B')
      case 'gate_a': return fac('entrance')
      case 'gate_b': return nb ? fac('entrance') : fac('checkin', 192, -166)
      case 'hospital': case 'medical': return fac('hospital')
      case 'help': return fac('info')
      case 'wheel': return by('exp', 'H')
      case 'park': return by('exp', 'F') ?? by('exp', 'FT')
      case 'space': return by('exp', 'I') ?? by('exp', 'ST')
      case 'hype': return by('exp', 'E')
      case 'bus': return fac('bus')
      case 'camp_tents': return fac('camping')
      case 'lockers_1': return fac('lockers', -148, 215)
      case 'lockers_2': return fac('lockers', 127, -260)
      case 'water_1': return fac('water', -118, 70)
      case 'water_2': return fac('water', 58, 62)
      case 'topup_1': return fac('topup', -200, 187)
      case 'topup_2': return fac('topup', 111, 124)
      case 'vip_platform': return fac('vip', -212, 30)
      case 'wc_gate': return fac('wc', -176, 184)
      case 'wc_vip': return fac('wc', -232, 46)
      case 'wc_ne': return fac('wc', 160, 89)
      default: return undefined
    }
  })()
  return hit ?? null
}
/** Which of the app's three stages a map place is (for "See who's playing"). */
export function stageIdOf(p: Poi, festival: 'bp' | 'nb'): 'main' | 'essence' | 'arena' | null {
  if (festival === 'nb') return p.kind === 'stage' && p.marker === 'B' ? 'main' : p.kind === 'stage' && p.marker === 'C' ? 'arena' : p.kind === 'exp' && p.marker === 'BG' ? 'essence' : null
  return p.kind !== 'stage' ? null : p.marker === 'A' ? 'main' : p.marker === 'B' ? 'essence' : p.marker === 'C' ? 'arena' : null
}
/** On foot: the straight line plus a quarter for going round things, at 75 m a minute. */
export const walkFrom = (a: [number, number], b: [number, number]) => Math.max(1, Math.round((Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.25) / 75))

/** Nearest landmark (stage / experience) and walking time. */
export function nearby(p: Poi, all: Poi[], lang: 'en' | 'ro'): { name: string; metres: number; minutes: number } | null {
  let best: Poi | null = null, bd = Infinity
  for (const q of all) {
    if (q.tier !== 1 || q.id === p.id || q.kind === 'fac') continue
    const d = Math.hypot(q.m[0] - p.m[0], q.m[1] - p.m[1])
    if (d < bd) { bd = d; best = q }
  }
  return best ? { name: title(best, lang), metres: Math.round(bd / 5) * 5, minutes: Math.max(1, Math.round(bd / 75)) } : null
}
export function walkMinutes(a: Poi, b: Poi) {
  return Math.max(1, Math.round(Math.hypot(a.m[0] - b.m[0], a.m[1] - b.m[1]) / 75))
}
