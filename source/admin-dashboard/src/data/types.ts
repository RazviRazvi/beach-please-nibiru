export type FestivalId = "bp" | "nb";
export type StageId = string;
/** `tag` is the short name shown in charts; `event` is the Arena festival on that day, if there is one */
export interface Day { id: string; dow: string; num: string; long: string; date: string; tag: string; event: string }
export interface Stage { id: StageId; name: string }
export interface AppSet {
  id: string; day: string; stage: StageId; artist: string; genre: string | null;
  time: string; end: string;
  /** minutes from midnight of the festival day; after-midnight sets run past 1440 */
  from: number; to: number;
  headliner: boolean; approx: boolean;
  /** one whole festival night listed as a single row */
  event: boolean;
}
export interface FestivalData {
  id: FestivalId; name: string; dates: string; place: string; word: "festival" | "season";
  days: Day[]; stages: Stage[]; sets: AppSet[];
  appDay: string; appTime: string;
  news: { title: string; date: string }[];
  source: string;
}
export type ProductType = "pass" | "camping" | "addon" | "promenade" | "festival" | "extra";
/** `from`: the app lists a starting price; `example`: the app marks the price as an example */
export interface Product { id: string; name: string; type: ProductType; price: number; soldOut: boolean; example: boolean; from: boolean }
export interface Shop { currency: "EUR" | "lei"; types: { id: ProductType; name: string }[]; products: Product[]; note: string; topups: number[] }
export interface Play { passName: string; tasks: { id: string; name: string; xp: number }[]; levels: { level: number; xp: number; name: string }[] }
export interface Prize { title: string; line: string }
export interface Prizes { day: Prize; all: Prize }
export interface NamedItem { id: string; name: string }
export interface AppData {
  readAt: string; version: string;
  festivals: Record<FestivalId, FestivalData>;
  shops: Record<FestivalId, Shop>;
  play: Record<FestivalId, Play>;
  games: { id: string; name: string; group: "arcade" | "picks"; xpMin: number; xpMax: number }[];
  looks: NamedItem[];
  artistFilters: { named: { artist: string; title: string }[]; generic: string; lastSummer: { artist: string; headliner: boolean }[] };
  shareTargets: NamedItem[];
  groups: { id: string; name: string; home: string }[];
  board: { players: Record<"adult" | "minor", string[]>; picks: Record<string, number>; prizes: Record<FestivalId, Record<"adult" | "minor", Prizes>> };
}

/* Fan clips, as the dashboard shows them (names already replaced by a made-up handle on the server side). */
export type ClipStatus = "new" | "approved" | "featured" | "rejected";
export interface ClipRow {
  id: string; artist: string; stage: string; day: string; dayId: string | null; time: string; fan: string; kind: "photo" | "video";
  song: string; status: ClipStatus; consent: "given" | "withdrawn"; demo: boolean; media: string | null; festival: FestivalId;
}
export interface PostRow { id: string; artist: string; platform: string; clips: number; lengthS: number; status: string; views: number; festival: FestivalId | null }
export interface ChallengeRow { id: string; artist: string; prompt: string; entries: number; festival: FestivalId }
export interface TrackRow { id: string; artist: string; title: string; released: boolean; demo: boolean }
export interface UgcData { live: boolean; clips: ClipRow[]; posts: PostRow[]; challenges: ChallengeRow[]; tracks: TrackRow[] }
