/* Sanity checks of the simulation: `node tools/check-sim.ts` after `npm install`. */
import { createServer } from "vite";
const s = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { model } = (await s.ssrLoadModule("/src/sim/model.ts")) as typeof import("../src/sim/model.ts");
const T = (await s.ssrLoadModule("/src/sim/time.ts")) as typeof import("../src/sim/time.ts");
const { reports } = (await s.ssrLoadModule("/src/sim/reports.ts")) as typeof import("../src/sim/reports.ts");
const { clashes } = (await s.ssrLoadModule("/src/sim/clashes.ts")) as typeof import("../src/sim/clashes.ts");
let bad = 0;
const ok = (c: boolean, m: string) => { if (!c) { bad++; console.error("FAIL", m); } };
const METRICS = ["checkins", "groups", "likes", "matches", "connects", "connectsU18", "requests", "accepted", "chats", "messages", "tasks", "games", "wordle", "looks", "shares", "filters", "tickets", "topups", "groupRequests", "groupMatches"] as const;
for (const id of ["bp", "nb"] as const) {
  const m = model(id), f = m.f, end = { date: T.lastDate(f), min: T.DAY_END };
  for (const clock of [end, { date: f.days.find((d) => d.id === f.appDay)!.date, min: 1423 }, { date: f.days[0].date, min: 1340 }]) {
    for (const r of [{ from: clock.date, to: clock.date }, { from: f.days[0].date, to: clock.date }, { from: T.firstDate(f), to: clock.date }]) {
      const b = T.buckets(r, f, clock), weeks = T.buckets(r, f, clock, true);
      for (const k of METRICS) {
        const total = m.total(k, r, clock), sum = b.reduce((n, x) => n + m.bucket(k, x, clock), 0);
        ok(total === sum, `${id} ${k} ${r.from}..${r.to}: chart ${sum} != total ${total}`);
        ok(total === weeks.reduce((n, x) => n + m.bucket(k, x, clock), 0), `${id} ${k} ${r.from}..${r.to}: weekly`);
        ok(total >= 0 && Number.isFinite(total), `${id} ${k} finite`);
      }
      ok(m.revenue(r, clock) === m.typeNames.reduce((n, t) => n + b.reduce((k, x) => k + m.revenueIn(x, clock, t.id), 0), 0), `${id} revenue by type`);
      ok(m.total("accepted", r, clock) <= m.total("requests", r, clock), `${id} accepted <= sent`);
      ok(m.total("connectsU18", r, clock) <= m.total("connects", r, clock), `${id} u18 connects`);
    }
  }
  ok(reports(m, { from: f.days[0].date, to: f.days.at(-1)!.date }, end, {}).every((x) => !x.u18 || x.handle === null), "no handle on Under 18 cases");
  const sample = f.days.filter((_, i) => f.days.length < 10 || i % 7 === 0 || (i > 19 && i < 27));
  console.log(id, sample.map((d) => [d.dow, m.people(d.date), m.active(d.date, 1430), Math.round(m.revenue({ from: d.date, to: d.date }, end) / 1000) + `K ${m.currency}`, m.total("looks", { from: d.date, to: d.date }, end), m.total("wordle", { from: d.date, to: d.date }, end), reports(m, { from: d.date, to: d.date }, end, {}).length].join(" ")).join(" | "));
  console.log("  levels", m.levels(end.date, end).map((l) => l.people).join(" "), "users", m.users(end.date), "presale €", m.revenue({ from: T.firstDate(f), to: T.addDays(f.days[0].date, -1) }, end));
  console.log("  top", f.sets.map((x) => [m.going(x, end), x.artist] as const).sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x.join(" ")).join(", "));
  console.log("  clash", clashes(m, { from: f.days[0].date, to: f.days.at(-1)!.date }, end).slice(0, 4).map((c) => `${c.a.artist}/${c.b.artist} ${c.both}`).join(", "));
}
await s.close();
console.log(bad ? `${bad} failed` : "simulation checks passed");
process.exit(bad ? 1 : 0);
