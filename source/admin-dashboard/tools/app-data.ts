/* Reads the festival data out of the BANDA mockup (one HTML file) so the dashboard uses the app's own names and times.
   Read-only: the mockup is never written. The result is kept as src/data/app-data.json, so the dashboard still runs
   when the mockup is missing or is being edited at that moment. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import path from "node:path";
import type { AppData, AppSet, FestivalData, Play, Prizes, Product, Shop, Stage } from "../src/data/types.ts";

const HERE = import.meta.dirname;
export const SNAPSHOT = path.resolve(HERE, "../src/data/app-data.json");
export const MOCKUP = process.env.BANDA_MOCKUP ?? path.resolve(HERE, "../../../CTF_HACKSTAGE_FULL/mockups/banda_v11_festival_mockup.html");

type Raw = Record<string, any>;

function block(html: string, part: string): string {
  const open = `<script data-part="${part}">`;
  const a = html.indexOf(open);
  const b = html.indexOf("</script>", a);
  if (a < 0 || b < 0) throw new Error(`no "${part}" block in the mockup`);
  return html.slice(a + open.length, b);
}

/** Evaluates one literal (`var NAME = <literal>;`) from a script block, with nothing else in scope. */
function literal<T>(src: string, name: string): T {
  const at = src.indexOf(`var ${name} = `);
  if (at < 0) throw new Error(`no ${name} in the mockup`);
  const start = at + `var ${name} = `.length;
  const end = src.indexOf(";\n", start);
  const value = runInNewContext(`JSON.stringify(${src.slice(start, end)})`, {}, { timeout: 500 });
  return JSON.parse(value) as T;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const v = h * 60 + m;
  return h < 12 ? v + 1440 : v; // 01:00 belongs to the night that started the evening before
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const plain = <T,>(v: unknown): T => JSON.parse(JSON.stringify(v)) as T;

function festival(D: Raw, id: "bp" | "nb"): FestivalData {
  const f = D.fest[id];
  const info = D.festivals[id];
  const year = /\d{4}/.exec(f.edition.name)![0];
  const long = f.days.length > 14;
  return {
    id,
    name: info.name,
    dates: info.dates,
    place: info.place,
    word: long ? "season" : "festival",
    days: f.days.map((d: Raw) => {
      const [, num, month] = String(d.long).split(" ");
      const date = `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, "0")}-${String(num).padStart(2, "0")}`;
      return { id: d.id, dow: d.dow, num: d.num, long: d.long, date, tag: long ? `${d.dow} ${d.num} ${month.slice(0, 3)}` : `${d.dow} ${d.num}`, event: d.event ?? "" };
    }),
    stages: D.stages.map((s: Raw): Stage => ({ id: s.id, name: id === "nb" && s.nb ? s.nb.name : s.name })),
    sets: f.sets.map((s: Raw): AppSet => {
      const from = toMin(s.time);
      let to = toMin(s.end ?? s.time);
      if (to <= from) to += 1440;
      // NIBIRU lists a whole festival night as one row ("Day 2 of 4"), before its acts have hours
      return { id: s.id, day: s.day, stage: s.stageId, artist: s.artist, genre: s.genre ?? null, time: s.time, end: s.end, from, to, headliner: !!s.headliner, approx: s.timeVerified === false, event: /^Day \d+ of \d+$/.test(s.from ?? "") };
    }),
    appDay: f.today,
    appTime: f.now,
    news: (info.news ?? []).map((n: Raw) => ({ title: n.title, date: n.date })),
    source: f.edition.source,
  };
}

export function extract(html: string, readAt: string): AppData {
  const window: Raw = {};
  const box = { window, document: {}, console: { log() {}, warn() {} }, setTimeout() {} };
  runInNewContext(block(html, "data"), box, { timeout: 2000 });
  const D = window.V6_DATA as Raw;
  const shop = (cur: "EUR" | "lei", types: [Product["type"], string, Raw[]][]): Shop => ({
    currency: cur,
    types: types.map(([id, name]) => ({ id, name })),
    products: types.flatMap(([type, , list]) => list.map((x): Product => ({ id: x.id, name: x.name, type, price: x.price, soldOut: !!x.soldOut, example: !!x.example, from: /^from/.test(x.unit ?? "") }))),
    note: D.tickets.note,
    topups: plain(D.topup.amounts),
  });
  const play = (): Play => ({
    passName: D.pass.title,
    tasks: D.tasks.list.map((t: Raw) => ({ id: t.id, name: t.title, xp: t.xp })),
    levels: D.pass.levels.map((l: Raw) => ({ level: l.level, xp: l.xp, name: l.title })),
  });

  // Beach, Please! first: the data block stands on it. Then the app's own NIBIRU blocks put the season, the shop and the Season Pass in place.
  const extras = literal<Raw[]>(block(html, "lineup"), "EXTRAS");
  const bp = { fest: festival(D, "bp"), play: play(), shop: shop("EUR", [["pass", "Passes", D.tiers], ["camping", "Camping", D.camping.items], ["addon", "Add-ons", [...extras, { id: "up_vip", name: `${D.upgrade.title} → VIP`, price: D.upgrade.official.vip.price }]]]) };
  runInNewContext(block(html, "nibiru"), box, { timeout: 2000 });
  runInNewContext(block(html, "nibiru-season"), box, { timeout: 2000 });
  window.V11_FEST.after("nb", false);
  const seg = (id: string) => D.tickets.segments.find((x: Raw) => x.id === id).label as string;
  const nb = { fest: festival(D, "nb"), play: play(), shop: shop("lei", [["promenade", seg("pass"), D.tiers], ["festival", seg("camping"), D.camping.items], ["extra", seg("extras"), D.extrasNow]]) };

  const filters = block(html, "story-artist-filters");
  const named = Object.entries(literal<Record<string, Raw>>(filters, "FILTERS")).map(([artist, f]) => ({ artist, title: f.title as string }));
  const generic = /title: '([^']+)', line: 'Spotlight/.exec(filters)?.[1] ?? "Main Stage Spotlight";
  const lastSummer = (D.fest.nb.archive?.sets ?? []).filter((x: Raw) => x.stageId === "arena") as Raw[];

  const board = block(html, "leaderboard");
  const a = board.indexOf("function prizes(S)"), b = board.indexOf("\n  }\n", a);
  if (a < 0 || b < 0) throw new Error("no prizes in the leaderboard");
  const prize = (id: string, minor: boolean) => plain<Prizes>(runInNewContext(`var L = { isMinor: function (S) { return S.minor; } }; function nb(S) { return S.festival === 'nb'; } ${board.slice(a, b + 4)}; JSON.parse(JSON.stringify(prizes(${JSON.stringify({ festival: id, minor })})))`, {}, { timeout: 500 }));

  return plain<AppData>({
    readAt,
    version: D.version,
    festivals: { bp: bp.fest, nb: nb.fest },
    shops: { bp: bp.shop, nb: nb.shop },
    play: { bp: bp.play, nb: nb.play },
    games: [
      ...D.games.arcade.map((g: Raw) => ({ id: g.id, name: g.title, group: "arcade", xpMin: g.xpMin, xpMax: g.xpMax })),
      ...D.games.list.map((g: Raw) => ({ id: g.id, name: g.title, group: "picks", xpMin: g.xp, xpMax: g.xp })),
    ],
    looks: literal<Raw[]>(block(html, "story-studio"), "STYLES").map((s) => ({ id: s.id, name: s.label })),
    artistFilters: { named, generic, lastSummer: lastSummer.map((s) => ({ artist: s.artist, headliner: !!s.headliner })) },
    shareTargets: D.story.targets.map((x: Raw) => ({ id: x.id, name: x.label })),
    groups: D.crews.map((c: Raw) => ({ id: c.id, name: c.name, home: c.home })),
    board: {
      players: literal<{ adult: string[]; minor: string[] }>(board, "NICK"),
      picks: literal<Record<string, number>>(board, "PICKS"),
      prizes: { bp: { adult: prize("bp", false), minor: prize("bp", true) }, nb: { adult: prize("nb", false), minor: prize("nb", true) } },
    },
  });
}

/** Refreshes the snapshot. Falls back to the last good one if the mockup cannot be read. */
export function refresh(log: (m: string) => void = console.log): void {
  try {
    const data = extract(readFileSync(MOCKUP, "utf8"), new Date().toISOString());
    if (!data.festivals.bp.sets.length || !data.festivals.nb.sets.length) throw new Error("the line-up is empty");
    const previous = existsSync(SNAPSHOT) ? (JSON.parse(readFileSync(SNAPSHOT, "utf8")) as AppData) : null;
    const same = previous && JSON.stringify({ ...previous, readAt: "" }) === JSON.stringify({ ...data, readAt: "" });
    if (!same) writeFileSync(SNAPSHOT, JSON.stringify(data, null, 1) + "\n");
    log(`[app-data] ${data.festivals.bp.sets.length} + ${data.festivals.nb.sets.length} sets read from the mockup${same ? " (unchanged)" : ""}`);
  } catch (e) {
    if (!existsSync(SNAPSHOT)) throw e;
    log(`[app-data] mockup not readable (${e instanceof Error ? e.message : e}); using the saved copy`);
  }
}
