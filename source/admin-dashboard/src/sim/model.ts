/* The simulation behind the dashboard. The line-up, stages, products and activity names are the app's own;
   every count here is invented: generated from a fixed seed and shaped to look like a festival
   (evenings busier than mornings, headliners bigger than openers, sales rising towards the gates opening). */
import { app } from "../data/app.ts";
import type { AppSet, Day, FestivalData, FestivalId, Product } from "../data/types.ts";
import { compact, eur, int } from "../ui/format.ts";
import { between, gauss, rnd } from "./rng.ts";
import { DAY_START, PRESALE_DAYS, SLOT, SLOTS, dates, daysBetween, done, type Bucket, type Clock, type Range } from "./time.ts";

type Shape = (min: number, date: string) => number;
export interface Leaf { id: string; name: string; perDay: (date: string) => number; shape: Shape }
export type Metric =
  | "checkins" | "groups" | "likes" | "matches" | "groupRequests" | "groupMatches" | "connects" | "connectsU18" | "requests" | "accepted" | "chats" | "messages"
  | "tasks" | "games" | "looks" | "filters" | "shares" | "wordle" | "tickets" | "topups";

const SCALE = {
  bp: { people: 46_000, plans: 58_000, unique: 88_000 },
  nb: { people: 21_000, plans: 64_000, unique: 330_000 },
} as const;

export class Model {
  readonly f: FestivalData;
  readonly id: FestivalId;
  readonly products: Product[];
  readonly typeNames: { id: string; name: string }[];
  private cache = new Map<string, number[]>();
  private leafCache = new Map<Metric, Leaf[]>();
  private strength = new Map<string, number>();
  private byDate = new Map<string, AppSet[]>();

  constructor(id: FestivalId) {
    this.id = id;
    this.f = app.festivals[id];
    const shop = app.shops[id];
    this.products = shop.products;
    this.typeNames = shop.types;
    for (const d of this.f.days) this.byDate.set(d.date, this.f.sets.filter((s) => s.day === d.id));
    const going = this.f.days.map((d) => this.setsOn(d.date).reduce((n, s) => n + this.popularity(s), 0));
    const top = Math.max(...going);
    this.f.days.forEach((d, i) => {
      if (!this.long) return this.strength.set(d.date, 0.5 + 0.6 * (going[i] / top));
      // a season: quiet weekdays on the Promenade, fuller weekends, and the Arena festivals on top
      const weekend = ["Fri", "Sat", "Sun"].includes(d.dow) ? 0.11 : 0;
      const arena = this.setsOn(d.date).filter((s) => s.stage === "arena").reduce((n, s) => Math.max(n, this.popularity(s)), 0);
      this.strength.set(d.date, 0.3 + weekend + (this.setsOn(d.date).some((s) => s.stage === "main") ? 0.07 : 0) + 2.1 * arena);
    });
  }

  /** a season of weeks, not a festival of days */
  get long() { return this.f.days.length > 14; }
  get passName() { return app.play[this.id].passName; }
  get topups() { return app.shops[this.id].topups; }
  get currency() { return app.shops[this.id].currency; }
  money = (n: number) => (this.currency === "EUR" ? eur(n) : `${int(n)} lei`);
  moneyShort = (n: number) => (this.currency === "EUR" ? `€${compact(n)}` : `${compact(n)} lei`);
  setsOn(date: string): AppSet[] { return this.byDate.get(date) ?? []; }
  typeOf(p: Product): string { return p.type; }

  /* ───────────── the line-up ───────────── */
  /** 0..1: the share of people with a plan who saved this set */
  private popularity(s: AppSet): number {
    const k = `pop|${s.id}`;
    const mid = (s.from + s.to) / 2;
    if (this.long) {
      // the whole run of a festival shares one pull, a little stronger on its last night
      if (s.stage === "arena") return between(`pop|nb|${s.event ? s.artist : s.id}`, 0.15, 0.27) * between(k, 0.92, 1.08) * (s.event || s.genre === "Popcorn Days" ? 1 : 0.7);
      return s.stage === "main" ? between(`pop|nb|${s.artist}`, 0.05, 0.085) * between(k, 0.85, 1.15) : between(`pop|nb|${s.artist}`, 0.018, 0.034) * between(k, 0.85, 1.15);
    }
    const hour = 0.45 + 0.55 * gauss(mid, 1430, 170);
    if (s.headliner) return (s.stage === "essence" ? between(k, 0.17, 0.25) : between(k, 0.29, 0.42)) * (0.85 + 0.15 * hour);
    const base = s.stage === "main" ? between(k, 0.08, 0.19) : s.stage === "essence" ? between(k, 0.05, 0.14) : between(k, 0.04, 0.1);
    return base * hour;
  }
  /** People who tapped "I'm going", as of the clock: plans for later days are still filling up. */
  going(s: AppSet, clock: Clock): number {
    const date = this.dateOf(s);
    const ahead = Math.max(0, daysBetween(clock.date, date));
    return Math.round(SCALE[this.id].plans * this.popularity(s) * (0.3 + 0.7 * Math.exp(-ahead / 16)));
  }
  private days = new Map<string, Day>();
  dayOf(s: AppSet): Day {
    let d = this.days.get(s.day);
    if (!d) this.days.set(s.day, (d = this.f.days.find((x) => x.id === s.day)!));
    return d;
  }
  dateOf(s: AppSet): string {
    return this.dayOf(s).date;
  }
  setsIn(r: Range): AppSet[] {
    const ids = new Set(this.f.days.filter((d) => d.date >= r.from && d.date <= r.to).map((d) => d.id));
    return this.f.sets.filter((s) => ids.has(s.day));
  }
  playing(clock: Clock): AppSet[] {
    const order = this.f.stages.map((s) => s.id);
    return this.setsOn(clock.date).filter((s) => s.from <= clock.min && s.to > clock.min).sort((a, b) => Number(b.headliner) - Number(a.headliner) || order.indexOf(a.stage) - order.indexOf(b.stage));
  }
  plans(clock: Clock): number {
    const ahead = Math.max(0, daysBetween(clock.date, this.f.days[this.f.days.length - 1].date));
    return Math.round(SCALE[this.id].plans * (0.5 + 0.5 * Math.exp(-ahead / 40)));
  }
  stage(id: string): string {
    return this.f.stages.find((s) => s.id === id)?.name ?? id;
  }

  /* ───────────── people ───────────── */
  people(date: string): number {
    const s = this.strength.get(date);
    return s ? Math.round(SCALE[this.id].people * s * between(`people|${this.id}|${date}`, 0.97, 1.03)) : 0;
  }
  /** people who used the app at least once by the end of this date */
  users(date: string): number {
    const d = Math.min(0, daysBetween(this.f.days[0].date, date));
    const inFest = this.f.days.filter((x) => x.date <= date).length;
    if (this.long) return Math.round(SCALE[this.id].unique * (0.16 * Math.exp(d / 16) + (0.84 * (1 - Math.exp(-inFest / 34))) / (1 - Math.exp(-this.f.days.length / 34))));
    const pre = 0.46 * Math.exp(d / 13);
    return Math.round(SCALE[this.id].unique * Math.min(1, pre + (inFest ? 0.2 + 0.08 * inFest : 0)));
  }
  /** people with the app open at a moment (a level, not a sum) */
  active(date: string, min: number): number {
    const n = this.people(date);
    if (!n) return Math.round(this.users(date) * 0.035 * (0.15 + this.home(min, date)));
    return Math.round(n * 0.4 * this.crowd(min, date) * (1 + 0.05 * (this.smooth(`act|${this.id}|${date}`, min) - 0.5)));
  }

  /* ───────────── shapes over the day ───────────── */
  private smooth(key: string, min: number): number {
    const x = min / 45, i = Math.floor(x), t = x - i, e = t * t * (3 - 2 * t);
    return rnd(`${key}|${i}`) * (1 - e) + rnd(`${key}|${i + 1}`) * e;
  }
  private home: Shape = (m) => 0.55 * gauss(m, 790, 150) + gauss(m, 1260, 130);
  private crowd: Shape = (m, date) => {
    const up = 1 / (1 + Math.exp(-(m - 1120) / 55)), down = 1 / (1 + Math.exp((m - 1655) / 48));
    let bump = 0;
    for (const s of this.setsOn(date)) if (s.headliner) bump += 0.16 * gauss(m, s.from - 8, 26) + 0.08 * gauss(m, s.to + 6, 18);
    return 0.05 + 0.1 * gauss(m, 900, 120) + 0.74 * up * down + bump * up;
  };
  private gate: Shape = (m) => gauss(m, 1090, 75) + 0.45 * gauss(m, 1235, 60);
  private after: Shape = (m, d) => 0.5 * gauss(m, 740, 110) + 0.5 * this.crowd(m, d) + 0.7 * gauss(m, 1590, 95);
  private social: Shape = (m, d) => 0.7 * gauss(m, 1010, 140) + 0.6 * this.crowd(m, d);
  private puzzle: Shape = (m) => gauss(m, 800, 150) + 0.7 * gauss(m, 1120, 90) + 0.15 * gauss(m, 1400, 120);

  /* ───────────── daily totals ───────────── */
  /** people on site × a rate on festival days; a smaller, rising number in the weeks before */
  private flow(key: string, rate: number, before: number): (date: string) => number {
    return (date) => {
      const n = this.people(date), w = between(`flow|${this.id}|${key}|${date}`, 0.93, 1.07);
      if (n) return n * rate * w;
      if (!before) return 0;
      return SCALE[this.id].people * rate * before * Math.exp(daysBetween(this.f.days[0].date, date) / 11) * w;
    };
  }
  private leaf(id: string, name: string, rate: number, shape: Shape, before = 0): Leaf {
    const perDay = this.flow(id, rate, before);
    return { id, name, perDay, shape: (m, d) => (this.people(d) ? shape(m, d) : this.home(m, d)) };
  }

  leaves(metric: Metric): Leaf[] {
    let l = this.leafCache.get(metric);
    if (!l) this.leafCache.set(metric, (l = this.make(metric)));
    return l;
  }
  private make(metric: Metric): Leaf[] {
    const L = this.leaf.bind(this);
    switch (metric) {
      case "checkins": return [L("checkins", "Wristband check-ins", 1, this.gate)];
      case "groups": return [L("groups", "Groups formed", 0.034, this.social, 0.8)];
      case "likes": return [L("likes", "Likes", 0.92, this.social, 0.25)];
      case "matches": return [L("matches", "Mutual matches", 0.118, this.social, 0.25)];
      case "groupRequests": return [L("groupRequests", "Group Match requests", 0.041, this.social, 0.3)];
      case "groupMatches": return [L("groupMatches", "Group Matches", 0.023, this.social, 0.3)];
      case "connects": return [L("nfc", "Wristband tap", 0.21, this.crowd), L("qr", "QR scan", 0.13, this.crowd), L("code", "Friend code", 0.045, this.crowd)];
      case "connectsU18": return [L("connectsU18", "Under 18 wristband connects", 0.052, this.crowd)];
      case "requests": return [L("requests", "Friend requests sent", 0.44, this.social, 0.2)];
      case "accepted": return [L("accepted", "Friend requests accepted", 0.318, this.social, 0.2)];
      case "chats": return [L("chats", "Chats started", 0.19, this.social, 0.25)];
      case "messages": return [L("messages", "Messages", 8.6, this.social, 0.12)];
      case "tasks": {
        const rate: Record<string, number> = { checkin: 0.44, water: 0.31, crew: 0.27, story: 0.19, bet: 0.16, lyric: 0.12, bingo: 0.1, radar: 0.08 };
        return app.play[this.id].tasks.map((t) => L(t.id, t.name, rate[t.id] ?? 0.1, t.id === "story" ? this.after : this.crowd));
      }
      case "games": {
        const rate: Record<string, number> = { wordle: 0.29, spin: 0.25, drop: 0.2, catch: 0.17, bet: 0.16, lyric: 0.12, loud: 0.11, bingo: 0.1, radar: 0.08 };
        return app.games.map((g) => L(g.id, g.name, rate[g.id] ?? 0.1, g.id === "wordle" ? this.puzzle : this.social, g.id === "wordle" ? 0.3 : 0));
      }
      case "wordle": {
        const share = [0.01, 0.06, 0.21, 0.31, 0.24, 0.11, 0.06];
        return share.map((s, i) => L(`w${i + 1}`, i === 6 ? "Not solved" : `${i + 1}`, 0.29 * s, this.puzzle, 0.3));
      }
      case "looks": {
        const rate: Record<string, number> = { vhs: 0.058, raw: 0.049, film35: 0.041, glitch: 0.033, y2k: 0.03, receipt: 0.027, editorial: 0.02, thermal: 0.016 };
        return app.looks.map((s) => L(`look_${s.id}`, s.name, rate[s.id] ?? 0.02, this.after));
      }
      case "shares": {
        const rate: Record<string, number> = { instagram: 0.118, tiktok: 0.072, save: 0.061 };
        return app.shareTargets.map((s) => L(`share_${s.id}`, s.name, rate[s.id] ?? 0.05, this.after));
      }
      case "filters": {
        // NIBIRU's filters still read last summer's Arena nights: the 2027 festivals have no act hours yet
        if (this.id === "nb") {
          return app.artistFilters.lastSummer.map((x) => L(`af_${x.artist}`, x.artist, (x.headliner ? between(`af|${x.artist}`, 0.006, 0.01) : between(`af|${x.artist}`, 0.0012, 0.003)) * (this.namedFilter(x.artist) ? 1.6 : 1), this.after));
        }
        // a filter is suggested only from photos taken during a set on the biggest stage, so only those artists can appear
        const byArtist = new Map<string, AppSet[]>();
        for (const s of this.f.sets) if (s.stage === "main") byArtist.set(s.artist, [...(byArtist.get(s.artist) ?? []), s]);
        const out = [...byArtist].map(([artist, sets]): Leaf => ({
          id: `af_${artist}`, name: artist,
          perDay: (date) => {
            const s = sets.find((x) => this.dateOf(x) === date);
            return s ? this.people(date) * this.popularity(s) * 0.17 * (this.namedFilter(artist) ? 1.7 : 1) * between(`af|${s.id}`, 0.8, 1.2) : 0;
          },
          shape: (m, date) => {
            const s = sets.find((x) => this.dateOf(x) === date);
            return s && m > s.from ? gauss(m, s.to + 25, 50) + 0.1 * gauss(m, 1640, 60) : 0;
          },
        }));
        out.push({ id: "af_travis", name: "Travis Scott 2024", perDay: this.flow("af_travis", 0.0042, 0), shape: this.after });
        return out;
      }
      case "tickets": return this.products.map((p) => ({ id: p.id, name: p.name, perDay: this.sales(p), shape: this.home }));
      case "topups": {
        const rate: Record<number, number> = { 50: 0.11, 100: 0.24, 200: 0.13, 500: 0.028 };
        return this.topups.map((n) => L(`top_${n}`, `${n} lei`, rate[n] ?? 0.05, this.gate, 0.05));
      }
    }
  }
  namedFilter(artist: string): string | null {
    const clean = artist.replace(/ \d{4}$/, "");
    return app.artistFilters.named.find((x) => x.artist === clean)?.title ?? null;
  }
  private sales(p: Product): (date: string) => number {
    const first = this.f.days[0].date, last = this.f.days[this.f.days.length - 1].date;
    const rate: Record<string, number> = {
      ga: 210, gaplus: 92, gc: 58, vip: 41, ultra: 15, ultragc: 8, camp_pass: 64, camp_pre: 33, glamp_2: 6, glamp_4: 4, camp_van: 7,
      bus: 120, airport: 34, locker: 96, fastlane: 78, power: 88, up_vip: 19,
    };
    return (date) => {
      const t = daysBetween(first, date), w = between(`sale|${this.id}|${p.id}|${date}`, 0.72, 1.28);
      const weekend = [0, 5, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()) ? 1.18 : 1;
      if (this.long) return this.seasonSales(p, date, t, w, weekend);
      const build = 0.35 + 0.65 * Math.exp(Math.min(0, t) / 12);
      const n = (rate[p.id] ?? 10) * build * w * weekend;
      if (p.soldOut) return t < -PRESALE_DAYS * 0.45 ? n * 1.6 : 0; // sold out weeks before
      if (p.type === "addon") return t < 0 ? n * 0.8 : date <= last ? n * 4.2 : 0;
      if (p.type === "camping") return t < 0 ? n : n * 0.3 * Math.max(0.15, 1 - t / 3);
      return t < 0 ? n * 1.25 : n * (1.7 - 0.32 * t);
    };
  }

  /** NIBIRU: small tickets for tonight every day, and full passes that climb towards each festival. */
  private seasonSales(p: Product, date: string, t: number, w: number, weekend: number): number {
    const lead = Math.exp(Math.min(0, t) / 9), n = this.people(date);
    if (p.type === "festival") {
      const run = this.f.days.filter((d) => d.event === p.name);
      const last = run.length ? daysBetween(date, run[run.length - 1].date) : -1;
      if (last < 0) return 0;
      const total = (between(`fest|${p.id}`, 3600, 6200) * 300) / (p.price + 60);
      return (total / 15) * Math.exp(-last / 15) * w * weekend;
    }
    if (p.id === "nb_balkan") {
      const next = this.f.days.filter((d) => d.event === "Balkan Fire" && d.date >= date)[0];
      return next ? 210 * Math.exp(-daysBetween(date, next.date) / 6) * w : 0;
    }
    if (p.id === "nb_garden") return n && this.setsOn(date).some((s) => s.stage === "essence") ? 290 * w * weekend : 34 * lead * w;
    const rate: Record<string, number> = { prom_day: 0.2, prom_any: 0.085, nb_bus: 0.075, nb_drinks: 0.05 };
    return (n || 5200 * lead) * (rate[p.id] ?? 0.02) * w * (n ? 1 : 0.5);
  }

  /* ───────────── counting ───────────── */
  /** The 48 half hours of one day, as whole numbers that add up exactly to the day's total. */
  private slots(metric: Metric, leaf: Leaf, date: string): number[] {
    const key = `${metric}|${leaf.id}|${date}`;
    let s = this.cache.get(key);
    if (s) return s;
    const total = Math.round(leaf.perDay(date));
    const weight = Array.from({ length: SLOTS }, (_, i) => {
      const m = DAY_START + SLOT * (i + 0.5);
      return leaf.shape(m, date) * (0.86 + 0.28 * rnd(`${this.id}|${key}|${i}`));
    });
    const sum = weight.reduce((a, b) => a + b, 0) || 1;
    let acc = 0, prev = 0;
    s = weight.map((w) => {
      acc += w;
      const at = Math.round((total * acc) / sum), v = at - prev;
      prev = at;
      return v;
    });
    this.cache.set(key, s);
    return s;
  }
  private part(metric: Metric, leaf: Leaf, date: string, a: number, b: number, clock: Clock): number {
    if (date > clock.date) return 0;
    const s = this.slots(metric, leaf, date);
    let n = 0;
    for (let i = a; i < b; i++) n += date < clock.date ? s[i] : Math.floor(s[i] * done(date, i, clock));
    return n;
  }
  leafIn(metric: Metric, leaf: Leaf, b: Bucket, clock: Clock): number {
    return b.dates.reduce((n, d) => n + this.part(metric, leaf, d, b.a, b.b, clock), 0);
  }
  bucket(metric: Metric, b: Bucket, clock: Clock): number {
    return this.leaves(metric).reduce((n, l) => n + this.leafIn(metric, l, b, clock), 0);
  }
  leafTotal(metric: Metric, leaf: Leaf, r: Range, clock: Clock): number {
    return dates(r).reduce((n, d) => n + this.part(metric, leaf, d, 0, SLOTS, clock), 0);
  }
  total(metric: Metric, r: Range, clock: Clock): number {
    return this.leaves(metric).reduce((n, l) => n + this.leafTotal(metric, l, r, clock), 0);
  }
  items(metric: Metric, r: Range, clock: Clock): { id: string; name: string; value: number }[] {
    return this.leaves(metric).map((l) => ({ id: l.id, name: l.name, value: this.leafTotal(metric, l, r, clock) }));
  }

  /* ───────────── money ───────────── */
  private priceOf = (id: string) => this.products.find((p) => p.id === id)?.price ?? 0;
  revenueIn(b: Bucket, clock: Clock, type?: string): number {
    return this.leaves("tickets").reduce((n, l) => {
      const p = this.products.find((x) => x.id === l.id)!;
      return type && this.typeOf(p) !== type ? n : n + this.leafIn("tickets", l, b, clock) * p.price;
    }, 0);
  }
  revenue(r: Range, clock: Clock): number {
    return this.leaves("tickets").reduce((n, l) => n + this.leafTotal("tickets", l, r, clock) * this.priceOf(l.id), 0);
  }

  /* ───────────── experience points ───────────── */
  xpPer(metric: "tasks" | "games", id: string): number {
    if (metric === "tasks") return app.play[this.id].tasks.find((t) => t.id === id)?.xp ?? 0;
    const g = app.games.find((x) => x.id === id);
    return g ? Math.round((g.xpMin + (g.xpMax - g.xpMin) * between(`xp|${id}`, 0.4, 0.6)) / 5) * 5 : 0;
  }
  xpIn(b: Bucket, clock: Clock, metric: "tasks" | "games"): number {
    // the four Festival Picks games are tasks too: their points are counted once, as tasks
    return this.leaves(metric).reduce((n, l) => (metric === "games" && app.play[this.id].tasks.some((t) => t.id === l.id) ? n : n + this.leafIn(metric, l, b, clock) * this.xpPer(metric, l.id)), 0);
  }
  xp(r: Range, clock: Clock): number {
    return (["tasks", "games"] as const).reduce((n, m) => n + this.leaves(m).reduce((k, l) => (m === "games" && app.play[this.id].tasks.some((t) => t.id === l.id) ? k : k + this.leafTotal(m, l, r, clock) * this.xpPer(m, l.id)), 0), 0);
  }
  /** People on each Battle Pass level, from the points given out so far (a spread around the average). */
  levels(until: string, clock: Clock): { level: number; name: string; xp: number; people: number }[] {
    const end = until < clock.date ? until : clock.date;
    const start = this.f.days[0].date;
    if (end < start) return [];
    const r = { from: start, to: end };
    const players = Math.round(this.users(end) * 0.74);
    const mean = this.xp(r, clock) / Math.max(1, players);
    const spread = 0.72, mu = Math.log(Math.max(1, mean)) - (spread * spread) / 2;
    const cdf = (x: number) => 0.5 * (1 + erf((Math.log(x) - mu) / (spread * Math.SQRT2)));
    const steps = [{ level: 0, xp: 0, name: "Not on level 1 yet" }, ...app.play[this.id].levels];
    let used = 0;
    return steps.map((l, i) => {
      const hi = steps[i + 1] ? cdf(steps[i + 1].xp) : 1;
      const upTo = Math.round(players * hi), people = upTo - used;
      used = upTo;
      return { level: l.level, name: l.name, xp: l.xp, people };
    });
  }
}

function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}

const models: Partial<Record<FestivalId, Model>> = {};
export const model = (id: FestivalId): Model => (models[id] ??= new Model(id));
