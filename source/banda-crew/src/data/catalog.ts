import { HERO, personPhoto } from '../assets'
// Demo catalog. Line-ups are a DEMO mix (2027 announced names + past/affiliate
// artists) and are not official. No artist likenesses are used: artist cards are
// generated typographic art.

export type EventId = 'bp27' | 'nb27'
export type Skin = 'bp' | 'nibiru'

export interface Stage {
  id: string
  name: string
  short: string
  hue: number // card art hue
  perk: { en: string; ro: string; sponsor?: string }
}
export interface Artist {
  id: string
  name: string
  stage: string
  rare?: boolean
  genre: string
  songs: string[]
  hue: number
}
export interface SetSlot {
  id: string
  artist: string
  stage: string
  start: string // "HH:MM" festival-local
  end: string
  dropAt?: string // the "drop" song moment for Drop Sync
  dropSong?: string
}
export interface Totem {
  id: number
  name: string
  near: string
  sponsor?: string
  staffed: boolean
  x: number // map %
  y: number
}
export interface FestEvent {
  id: EventId
  skin: Skin
  brand: string
  title: string
  subtitle: { en: string; ro: string }
  dates: string
  place: string
  day: { en: string; ro: string }
  hero: string
  stages: Stage[]
  artists: Artist[]
  sets: SetSlot[]
  totems: Totem[]
  presale: { en: string; ro: string; price: string }
}

const bpStages: Stage[] = [
  { id: 'main', name: 'Main Stage', short: 'MAIN', hue: 120, perk: { en: 'Golden Circle upgrade for one headline set', ro: 'Upgrade Golden Circle pentru un set headliner', sponsor: 'Beach, Please!' } },
  { id: 'beach', name: 'Beach Stage', short: 'BEACH', hue: 190, perk: { en: 'Skip-the-line at every Beach Bar, all night', ro: 'Fără coadă la toate Beach Bar-urile, toată noaptea', sponsor: 'Ursus' } },
  { id: 'arena', name: 'Arena Stage', short: 'ARENA', hue: 300, perk: { en: 'Free ride on the Ferris wheel for your whole crew', ro: 'Tură gratuită în roata mare pentru tot crew-ul', sponsor: 'Orange' } },
]

const bpArtists: Artist[] = [
  { id: 'uzi', name: 'Lil Uzi Vert', stage: 'main', rare: true, genre: 'Rage / Emo rap', songs: ['XO Tour Llif3', 'Money Longer'], hue: 140 },
  { id: 'yeat', name: 'Yeat', stage: 'main', genre: 'Rage', songs: ['Get Busy', 'Monëy so big'], hue: 95 },
  { id: 'trippie', name: 'Trippie Redd', stage: 'main', genre: 'Melodic rap', songs: ['Miss The Rage', 'Love Scars'], hue: 0 },
  { id: 'swae', name: 'Swae Lee', stage: 'main', genre: 'Melodic', songs: ['Sunflower', 'Unforgettable'], hue: 45 },
  { id: 'don', name: 'Don Toliver', stage: 'beach', genre: 'Psychedelic R&B', songs: ['No Idea', 'Lose My Mind'], hue: 25 },
  { id: 'tyla', name: 'Tyla', stage: 'beach', genre: 'Amapiano pop', songs: ['Water', 'Truth or Dare'], hue: 200 },
  { id: 'cench', name: 'Central Cee', stage: 'beach', rare: true, genre: 'UK drill', songs: ['Doja', 'Sprinter'], hue: 220 },
  { id: 'ken', name: 'Ken Carson', stage: 'beach', genre: 'Rage', songs: ['SS', 'Jennifer\u2019s Body'], hue: 270 },
  { id: 'future', name: 'Future', stage: 'arena', rare: true, genre: 'Trap', songs: ['Mask Off', 'Life Is Good'], hue: 330 },
  { id: 'bug', name: 'B.U.G. Mafia', stage: 'arena', genre: 'Romanian rap legends', songs: ['Sunt un golan', 'Pentru ce'], hue: 50 },
  { id: 'puya', name: 'Puya', stage: 'arena', genre: 'Balkan rap', songs: ['Undeva-n Balkani'], hue: 15 },
  { id: 'quavo', name: 'Quavo', stage: 'arena', genre: 'Trap', songs: ['Workin Me', 'Bad and Boujee'], hue: 285 },
]

const bpSets: SetSlot[] = [
  { id: 's-swae', artist: 'swae', stage: 'main', start: '19:30', end: '20:30', dropAt: '20:21', dropSong: 'Sunflower' },
  { id: 's-trippie', artist: 'trippie', stage: 'main', start: '21:00', end: '22:00', dropAt: '21:48', dropSong: 'Miss The Rage' },
  { id: 's-yeat', artist: 'yeat', stage: 'main', start: '22:30', end: '23:45', dropAt: '23:31', dropSong: 'Get Busy' },
  { id: 's-uzi', artist: 'uzi', stage: 'main', start: '00:30', end: '01:45', dropAt: '01:32', dropSong: 'XO Tour Llif3' },
  { id: 's-tyla', artist: 'tyla', stage: 'beach', start: '20:00', end: '21:00', dropAt: '20:44', dropSong: 'Water' },
  { id: 's-ken', artist: 'ken', stage: 'beach', start: '21:15', end: '22:15', dropAt: '22:02', dropSong: 'SS' },
  { id: 's-don', artist: 'don', stage: 'beach', start: '22:45', end: '23:50', dropAt: '23:36', dropSong: 'No Idea' },
  { id: 's-cench', artist: 'cench', stage: 'beach', start: '00:15', end: '01:15', dropAt: '01:02', dropSong: 'Sprinter' },
  { id: 's-puya', artist: 'puya', stage: 'arena', start: '19:45', end: '20:45', dropAt: '20:30', dropSong: 'Undeva-n Balkani' },
  { id: 's-bug', artist: 'bug', stage: 'arena', start: '21:15', end: '22:30', dropAt: '22:14', dropSong: 'Sunt un golan' },
  { id: 's-quavo', artist: 'quavo', stage: 'arena', start: '23:00', end: '00:00', dropAt: '23:47', dropSong: 'Bad and Boujee' },
  { id: 's-future', artist: 'future', stage: 'arena', start: '00:45', end: '02:00', dropAt: '01:41', dropSong: 'Mask Off' },
]

const bpTotems: Totem[] = [
  { id: 1, name: 'Main Stage Totem', near: 'main', sponsor: 'Ursus', staffed: true, x: 50, y: 18 },
  { id: 2, name: 'Beach Bar Totem', near: 'beach', sponsor: 'Orange', staffed: true, x: 18, y: 42 },
  { id: 3, name: 'Arena Gate Totem', near: 'arena', sponsor: 'BT', staffed: true, x: 82, y: 40 },
  { id: 4, name: 'Ferris Wheel Totem', near: 'arena', staffed: false, x: 70, y: 64 },
  { id: 5, name: 'Food Court Totem', near: 'main', sponsor: 'Lidl', staffed: true, x: 40, y: 58 },
  { id: 6, name: 'Medical & Info Totem', near: 'main', staffed: true, x: 56, y: 76 },
  { id: 7, name: 'Camping Gate Totem', near: 'beach', staffed: true, x: 22, y: 84 },
  { id: 8, name: 'Shoreline Totem', near: 'beach', sponsor: 'Mastercard', staffed: false, x: 8, y: 20 },
]

const nbStages: Stage[] = [
  { id: 'arena', name: 'NIBIRU Arena', short: 'ARENA', hue: 320, perk: { en: 'Fast-lane entry to NIBIRU Arena for the rest of the season', ro: 'Intrare fast-lane în NIBIRU Arena tot sezonul', sponsor: 'NIBIRU' } },
  { id: 'center', name: 'Center Stage', short: 'CENTER', hue: 265, perk: { en: 'A free round at the Beer Garden for your crew', ro: 'Un rând gratuit la Beer Garden pentru crew', sponsor: 'Ursus' } },
  { id: 'promenade', name: 'Promenade', short: 'PROMENADE', hue: 205, perk: { en: 'Unlimited Amusement Park rides tonight', ro: 'Ture nelimitate în Amusement Park în seara asta', sponsor: 'Hype Play' } },
]

const nbArtists: Artist[] = [
  { id: 'beckyg', name: 'Becky G', stage: 'arena', rare: true, genre: 'Latin pop', songs: ['Mayores', 'Shower'], hue: 330 },
  { id: 'lucenzo', name: 'Lucenzo', stage: 'arena', genre: 'Latin house', songs: ['Danza Kuduro'], hue: 20 },
  { id: 'inna', name: 'INNA', stage: 'arena', genre: 'Dance pop', songs: ['Hot', 'Up'], hue: 300 },
  { id: 'astan', name: 'Alexandra Stan', stage: 'arena', genre: 'Dance pop', songs: ['Mr. Saxobeat', 'Lemonade'], hue: 50 },
  { id: 'carlas', name: 'Carla\u2019s Dreams', stage: 'center', rare: true, genre: 'Pop', songs: ['Sub pielea mea', 'Antiexemplu'], hue: 260 },
  { id: 'irina', name: 'Irina Rimes', stage: 'center', genre: 'Pop', songs: ['Visele', 'Cosmos'], hue: 200 },
  { id: 'andra', name: 'Andra', stage: 'center', genre: 'Pop', songs: ['Iubirea schimbă tot'], hue: 345 },
  { id: 'motans', name: 'The Motans', stage: 'center', genre: 'Pop rock', songs: ['Insomnii'], hue: 230 },
  { id: 'bugn', name: 'B.U.G. Mafia', stage: 'promenade', rare: true, genre: 'Romanian rap legends', songs: ['Sunt un golan', 'Pentru ce'], hue: 45 },
  { id: 'puyan', name: 'Puya', stage: 'promenade', genre: 'Balkan rap', songs: ['Undeva-n Balkani'], hue: 15 },
  { id: 'drummers', name: 'Night Drummers', stage: 'promenade', genre: 'Live percussion', songs: [], hue: 185 },
  { id: 'planets', name: 'Museum of Planets DJ', stage: 'promenade', genre: 'Sunset house', songs: [], hue: 280 },
]

const nbSets: SetSlot[] = [
  { id: 'n-drummers', artist: 'drummers', stage: 'promenade', start: '20:00', end: '21:00', dropAt: '20:40' },
  { id: 'n-astan', artist: 'astan', stage: 'arena', start: '21:00', end: '22:00', dropAt: '21:46', dropSong: 'Mr. Saxobeat' },
  { id: 'n-irina', artist: 'irina', stage: 'center', start: '20:30', end: '21:30', dropAt: '21:12', dropSong: 'Visele' },
  { id: 'n-motans', artist: 'motans', stage: 'center', start: '21:45', end: '22:45', dropAt: '22:30', dropSong: 'Insomnii' },
  { id: 'n-puya', artist: 'puyan', stage: 'promenade', start: '21:30', end: '22:30', dropAt: '22:18', dropSong: 'Undeva-n Balkani' },
  { id: 'n-inna', artist: 'inna', stage: 'arena', start: '22:30', end: '23:30', dropAt: '23:16', dropSong: 'Hot' },
  { id: 'n-andra', artist: 'andra', stage: 'center', start: '23:00', end: '00:00', dropAt: '23:44', dropSong: 'Iubirea schimbă tot' },
  { id: 'n-bug', artist: 'bugn', stage: 'promenade', start: '23:00', end: '00:15', dropAt: '23:58', dropSong: 'Sunt un golan' },
  { id: 'n-lucenzo', artist: 'lucenzo', stage: 'arena', start: '23:45', end: '00:30', dropAt: '00:20', dropSong: 'Danza Kuduro' },
  { id: 'n-carlas', artist: 'carlas', stage: 'center', start: '00:15', end: '01:30', dropAt: '01:10', dropSong: 'Sub pielea mea' },
  { id: 'n-beckyg', artist: 'beckyg', stage: 'arena', start: '00:45', end: '02:00', dropAt: '01:38', dropSong: 'Mayores' },
  { id: 'n-planets', artist: 'planets', stage: 'promenade', start: '00:30', end: '03:00', dropAt: '01:55' },
]

const nbTotems: Totem[] = [
  { id: 1, name: 'Arena Planet Totem', near: 'arena', sponsor: 'NIBIRU', staffed: true, x: 50, y: 20 },
  { id: 2, name: 'Museum of Planets Totem', near: 'promenade', staffed: true, x: 22, y: 46 },
  { id: 3, name: 'Beer Garden Totem', near: 'center', sponsor: 'Ursus', staffed: true, x: 76, y: 44 },
  { id: 4, name: 'Hype Play Totem', near: 'promenade', sponsor: 'Hype Play', staffed: true, x: 30, y: 70 },
  { id: 5, name: 'Center Stage Totem', near: 'center', sponsor: 'BT', staffed: true, x: 66, y: 66 },
  { id: 6, name: 'Amusement Park Totem', near: 'promenade', staffed: false, x: 12, y: 84 },
  { id: 7, name: 'Info & Medical Totem', near: 'arena', staffed: true, x: 52, y: 84 },
  { id: 8, name: 'Shoreline Totem', near: 'arena', sponsor: 'Orange', staffed: false, x: 88, y: 18 },
]

export const EVENTS: Record<EventId, FestEvent> = {
  bp27: {
    id: 'bp27',
    skin: 'bp',
    brand: 'Beach, Please!',
    title: 'Beach, Please! 2027',
    subtitle: { en: 'The world\u2019s largest hip-hop festival', ro: 'Cel mai mare festival de hip-hop din lume' },
    dates: '7–11 July 2027',
    place: 'Nibiru, Costinești, Romania',
    day: { en: 'Day 3 · Fri 9 July', ro: 'Ziua 3 · Vin. 9 iulie' },
    hero: HERO.bp,
    stages: bpStages,
    artists: bpArtists,
    sets: bpSets,
    totems: bpTotems,
    presale: { en: 'Beach, Please! 2028 presale', ro: 'Presale Beach, Please! 2028', price: 'from €149' },
  },
  nb27: {
    id: 'nb27',
    skin: 'nibiru',
    brand: 'NIBIRU',
    title: 'Galaxia Festival · NIBIRU',
    subtitle: { en: 'Europe\u2019s biggest entertainment destination', ro: 'Cea mai mare destinație de divertisment din Europa' },
    dates: '24 Jun – 5 Sep 2027',
    place: 'NIBIRU, Costinești',
    day: { en: 'Night 23 of 74 · Fri 16 July', ro: 'Noaptea 23 din 74 · Vin. 16 iulie' },
    hero: HERO.nibiru,
    stages: nbStages,
    artists: nbArtists,
    sets: nbSets,
    totems: nbTotems,
    presale: { en: 'NIBIRU 2028 season pass', ro: 'Abonament sezon NIBIRU 2028', price: 'from 1 leu' },
  },
}

// ---------------------------------------------------------------------------
// People (demo profiles). Photos are AI-generated, not real people.
// ---------------------------------------------------------------------------
export type AgeBand = 'minor' | 'adult'
export interface Person {
  id: string
  name: string
  age: number
  band: AgeBand
  photo?: string
  from: string
  bio: { en: string; ro: string }
  likes: string[] // artist ids (both events)
  vibes: string[]
  crew?: { name: string; size: number }
  online?: boolean
  device?: 'A' | 'B'
}

const P = personPhoto

export const PEOPLE: Person[] = [
  { id: 'p1', name: 'Bianca', age: 22, band: 'adult', photo: P(1), from: 'Cluj-Napoca', bio: { en: 'Front row or nothing. Glitter is mandatory.', ro: 'Rândul întâi sau nimic. Sclipiciul e obligatoriu.' }, likes: ['uzi', 'yeat', 'ken', 'tyla', 'inna', 'beckyg'], vibes: ['front row', 'rage', 'glitter'] },
  { id: 'p2', name: 'Marcus', age: 25, band: 'adult', photo: P(2), from: 'London', bio: { en: 'Flew in from London for Uzi. Bucket hat stays on.', ro: 'Am venit din Londra pentru Uzi. Pălăria rămâne.' }, likes: ['uzi', 'cench', 'future', 'don', 'lucenzo'], vibes: ['UK crew', 'bucket hats'], crew: { name: 'Peckham Boys', size: 4 } },
  { id: 'p3', name: 'Daria', age: 21, band: 'adult', photo: P(3), from: 'București', bio: { en: 'Laser shows, braids and bad decisions at the Ferris wheel.', ro: 'Lasere, codițe și decizii proaste la roata mare.' }, likes: ['tyla', 'swae', 'don', 'yeat', 'carlas', 'irina'], vibes: ['dancer', 'sunrise'] },
  { id: 'p4', name: 'Luca', age: 24, band: 'adult', photo: P(4), from: 'Milano', bio: { en: 'Sunset on the sand, then straight to the Arena.', ro: 'Apus pe nisip, apoi direct în Arena.' }, likes: ['future', 'quavo', 'trippie', 'puya', 'lucenzo', 'beckyg'], vibes: ['sunset', 'trap'] },
  { id: 'p5', name: 'Ethan', age: 23, band: 'adult', photo: P(5), from: 'Manchester', bio: { en: 'Here with the lads. Looking for people who actually dance.', ro: 'Aici cu băieții. Caut oameni care chiar dansează.' }, likes: ['cench', 'ken', 'yeat', 'uzi'], vibes: ['moshpit', 'UK crew'], crew: { name: 'Manny Lads', size: 5 } },
  { id: 'p6', name: 'Sofia', age: 22, band: 'adult', photo: P(6), from: 'Iași', bio: { en: 'Curly hair, loud voice, knows every Tyla lyric.', ro: 'Păr creț, voce tare, știu toate versurile Tylei.' }, likes: ['tyla', 'swae', 'don', 'inna', 'astan', 'carlas'], vibes: ['singalong', 'dancer'] },
  { id: 'p7', name: 'Kofi', age: 26, band: 'adult', photo: P(7), from: 'Paris', bio: { en: 'Producer. Here to study the drops, stay for the people.', ro: 'Producător. Vin pentru drop-uri, rămân pentru oameni.' }, likes: ['future', 'trippie', 'yeat', 'don', 'bug'], vibes: ['producer', 'bass'] },
  { id: 'p8', name: 'Ana', age: 20, band: 'adult', photo: P(8), from: 'Constanța', bio: { en: 'Local. I know the shortcuts and the best shawarma.', ro: 'Localnică. Știu scurtăturile și cea mai bună shaorma.' }, likes: ['swae', 'tyla', 'puya', 'bug', 'irina', 'motans'], vibes: ['local guide', 'sunrise'] },
  { id: 'p9', name: 'Irina', age: 23, band: 'adult', photo: P(9), from: 'Brașov', bio: { en: 'Sunglasses at night, obviously.', ro: 'Ochelari de soare noaptea, evident.' }, likes: ['uzi', 'ken', 'trippie', 'beckyg', 'inna'], vibes: ['rage', 'fashion'] },
  { id: 'p10', name: 'Tom', age: 24, band: 'adult', photo: P(10), from: 'Dublin', bio: { en: 'First time in Romania. Teach me one word and I\u2019ll buy you a beer.', ro: 'Prima dată în România. Învață-mă un cuvânt și îți dau o bere.' }, likes: ['don', 'swae', 'future', 'quavo', 'lucenzo'], vibes: ['first-timer', 'chill'] },
  { id: 'p11', name: 'Mei', age: 22, band: 'adult', photo: P(11), from: 'Berlin', bio: { en: 'Blue lasers > everything.', ro: 'Laserele albastre > orice.' }, likes: ['yeat', 'ken', 'cench', 'uzi', 'astan', 'beckyg'], vibes: ['lasers', 'rage'] },
  { id: 'p12', name: 'Rareș', age: 25, band: 'adult', photo: P(12), from: 'Timișoara', bio: { en: 'B.U.G. Mafia since I was 7. Respect the legends.', ro: 'B.U.G. Mafia de la 7 ani. Respect pentru legende.' }, likes: ['bug', 'puya', 'future', 'quavo', 'bugn', 'puyan'], vibes: ['legends', 'old school'], crew: { name: 'Banat Crew', size: 3 } },
  { id: 'p13', name: 'Diego', age: 24, band: 'adult', photo: P(13), from: 'Madrid', bio: { en: 'Here for Becky G, staying for the beach.', ro: 'Pentru Becky G, rămân pentru plajă.' }, likes: ['beckyg', 'lucenzo', 'tyla', 'don', 'future'], vibes: ['latin', 'beach'] },
  { id: 'p14', name: 'Ioana', age: 21, band: 'adult', photo: P(14), from: 'Sibiu', bio: { en: 'Braids, pink glow sticks, NIBIRU every weekend.', ro: 'Codițe, glow stick-uri roz, NIBIRU în fiecare weekend.' }, likes: ['carlas', 'irina', 'inna', 'andra', 'tyla', 'swae'], vibes: ['NIBIRU regular', 'glow'] },
  { id: 'p15', name: 'Chloe', age: 20, band: 'adult', photo: P(15), from: 'Lyon', bio: { en: 'Space buns and a bad sense of direction. Meet at a totem?', ro: 'Coc dublu și zero simț al orientării. Ne vedem la un totem?' }, likes: ['tyla', 'uzi', 'yeat', 'motans', 'astan'], vibes: ['dancer', 'lost often'] },
  { id: 'p16', name: 'Amara', age: 23, band: 'adult', photo: P(16), from: 'Amsterdam', bio: { en: 'Golden hour chaser. Vibes over everything.', ro: 'Vânez golden hour. Vibe-ul e mai presus de orice.' }, likes: ['swae', 'don', 'tyla', 'future', 'beckyg', 'carlas'], vibes: ['sunset', 'vibes'] },
  // Minors (no photos shown to anyone, privacy by default). Only visible to other minors met in person.
  { id: 'm1', name: 'Vlad', age: 16, band: 'minor', from: 'Ploiești', bio: { en: 'Here with my older brother. Yeat fan.', ro: 'Aici cu fratele meu mai mare. Fan Yeat.' }, likes: ['yeat', 'ken', 'uzi'], vibes: ['rage'] },
  { id: 'm2', name: 'Alesia', age: 17, band: 'minor', from: 'Galați', bio: { en: 'Tyla or nothing.', ro: 'Tyla sau nimic.' }, likes: ['tyla', 'swae', 'inna'], vibes: ['dancer'] },
  { id: 'm3', name: 'Tudor', age: 15, band: 'minor', from: 'Craiova', bio: { en: 'Came with my parents and my best friend.', ro: 'Am venit cu părinții și cu cel mai bun prieten.' }, likes: ['uzi', 'future', 'bug'], vibes: ['first festival'] },
]

// Demo wristbands available at the scanner (in production: NFC UID → ticket DB).
export interface Wristband {
  uid: string
  name: string
  age: number
  photo?: string
  from: string
  checkIn: string
  pass: string
}
export const WRISTBANDS: Wristband[] = [
  { uid: 'BP27-04A1-7F3C', name: 'Andrei', age: 22, photo: P(5), from: 'București', checkIn: 'Gate B · 7 Jul 16:42', pass: 'General Access Plus' },
  { uid: 'BP27-19C4-22E8', name: 'Maria', age: 21, photo: P(14), from: 'Cluj-Napoca', checkIn: 'Gate A · 7 Jul 15:10', pass: 'Golden Circle' },
  { uid: 'BP27-3B77-91D0', name: 'Ilinca', age: 16, from: 'Constanța', checkIn: 'Gate A · 8 Jul 18:03 · parental consent ✓', pass: 'General Access (minor)' },
]

// Meet-up colours (shared screen colour for finding each other)
export const MEET_COLORS = [
  { name: 'Laser Lime', hex: '#00FF00' },
  { name: 'Planet Pink', hex: '#FFA0D1' },
  { name: 'Ice Blue', hex: '#BCE7FF' },
  { name: 'Nebula Violet', hex: '#C1A5FC' },
  { name: 'Sunset Gold', hex: '#FFC94D' },
  { name: 'Flare Red', hex: '#FF453A' },
  { name: 'Ultra Magenta', hex: '#E24CF8' },
  { name: 'Wave Cyan', hex: '#00E5FF' },
]

// Dedicație demo catalog. ORIGINAL placeholder lines written for the prototype.
// In production these map to licensed Global Records lyric snippets with timestamps.
export interface Lyric {
  id: string
  artist: string
  song: string
  line: string
  intents: string[]
  mood: string
  hue: number
}
export const LYRICS: Lyric[] = [
  { id: 'l1', artist: 'Global Records artist', song: 'Demo track · Vara asta', line: 'Rămâi în vara asta, nu pleca la primul val', intents: ['ramai', 'stay', 'nu pleca', 'dont go', 'leave', 'pleci', 'miss', 'dor'], mood: 'longing', hue: 200 },
  { id: 'l2', artist: 'Global Records artist', song: 'Demo track · Crew', line: 'Cu voi și nisipul pare acasă', intents: ['prieteni', 'friends', 'crew', 'acasa', 'home', 'multumesc', 'thanks', 'grateful'], mood: 'friendship', hue: 120 },
  { id: 'l3', artist: 'Global Records artist', song: 'Demo track · Scuze', line: 'Știu că am greșit, dar dansul ăsta e pentru tine', intents: ['scuze', 'sorry', 'iarta', 'forgive', 'gresit', 'my bad', 'apologize'], mood: 'apology', hue: 280 },
  { id: 'l4', artist: 'Global Records artist', song: 'Demo track · Lumini', line: 'În mii de lumini, tot pe tine te-am găsit', intents: ['love', 'iubesc', 'plac', 'like you', 'crush', 'cute', 'frumoasa', 'beautiful', 'found'], mood: 'crush', hue: 330 },
  { id: 'l5', artist: 'Global Records artist', song: 'Demo track · Răsărit', line: 'Ne prinde răsăritul și tot nu ne e destul', intents: ['sunrise', 'rasarit', 'all night', 'toata noaptea', 'party', 'petrecere', 'more', 'inca'], mood: 'hype', hue: 40 },
  { id: 'l6', artist: 'Global Records artist', song: 'Demo track · La anul', line: 'Același loc, la anul, promite-mi doar atât', intents: ['next year', 'la anul', 'again', 'iar', 'promise', 'promite', 'return', 'revenim'], mood: 'promise', hue: 160 },
  { id: 'l7', artist: 'Global Records artist', song: 'Demo track · Bravo', line: 'Ai fost cea mai tare voce din mulțime', intents: ['proud', 'mandru', 'bravo', 'congrats', 'felicitari', 'best', 'cel mai tare', 'legend'], mood: 'hype', hue: 90 },
]
