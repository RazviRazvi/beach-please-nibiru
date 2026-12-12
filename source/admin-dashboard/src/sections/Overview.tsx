import { useMemo } from "react";
import { isDone } from "../data/live.ts";
import { can, useApp } from "../store.ts";
import { clashes } from "../sim/clashes.ts";
import { reports } from "../sim/reports.ts";
import { winners } from "../sim/board.ts";
import { demoUgc } from "../sim/ugc-demo.ts";
import { addDays, buckets, dateInfo, dates, firstDate, hhmm, DAY_START, SLOT } from "../sim/time.ts";
import type { Metric } from "../sim/model.ts";
import { Bars, Legend, Split, TimeChart } from "../ui/charts.tsx";
import { Kpi, Kpis, Panel, type TableDef } from "../ui/kit.tsx";
import { compact, int, plural } from "../ui/format.ts";
import { Icon, type IconName } from "../ui/icons.tsx";
import { NightStrip } from "../ui/NightStrip.tsx";
import { useTrend } from "./trend.ts";

export function Overview() {
  const { id, m, clock, range, saved, ugc, go, live } = useApp();
  const f = m.f, first = f.days[0].date;
  const b = useMemo(() => buckets(range, f, clock), [range, f, clock]);
  const { trend, spark } = useTrend(b);
  const oneDay = range.from === range.to, isNow = range.from <= clock.date && range.to >= clock.date;
  const nights = f.days.filter((d) => d.date >= range.from && d.date <= range.to);

  const peakOf = (date: string) => {
    let best = 0, at = DAY_START;
    const end = date < clock.date ? 1800 : date === clock.date ? clock.min : -1;
    for (let t = DAY_START; t <= end; t += 15) { const v = m.active(date, t); if (v > best) { best = v; at = t; } }
    return { best, at };
  };
  const activeNow = m.active(clock.date, clock.min);
  const lastDay = range.to > clock.date ? clock.date : range.to;
  const before = addDays(clock.date, -1);
  const peaks = dates(range).filter((d) => d <= clock.date).map((d) => ({ d, ...peakOf(d) }));
  const top = peaks.reduce((a, c) => (c.best > a.best ? c : a), { d: lastDay, best: 0, at: DAY_START });
  const hourly = Array.from({ length: 12 }, (_, i) => m.active(clock.date, clock.min - (11 - i) * 60 < DAY_START ? DAY_START : clock.min - (11 - i) * 60));

  const all = useMemo(() => reports(m, { from: first, to: clock.date }, clock, saved.triage), [m, clock, saved.triage, first]);
  const inRange = all.filter((r) => r.date >= range.from && r.date <= range.to);
  const open = inRange.filter((r) => r.status === "open");
  const high = open.filter((r) => r.priority === "high").length;

  const money = m.revenue(range, clock);
  const types = m.typeNames.map((t, i) => ({ ...t, color: `var(--s${i + 1})`, value: b.reduce((n, x) => n + m.revenueIn(x, clock, t.id), 0) }));
  const sets = m.setsIn(range).map((s) => ({ ...s, going: m.going(s, clock) })).sort((x, y) => y.going - x.going);
  const setsDef: TableDef<(typeof sets)[number]> = { name: "Biggest sets", rows: sets, id: (s) => s.id, cols: [
    { key: "artist", head: "Artist", value: (s) => s.artist }, { key: "stage", head: "Stage", value: (s) => m.stage(s.stage) },
    { key: "when", head: "When", value: (s) => `${m.dayOf(s).tag} ${s.approx ? "~" : ""}${s.time}`, sort: (s) => `${s.day}${s.from}` }, { key: "going", head: "Going", num: true, value: (s) => s.going }] };
  const typeDef: TableDef<(typeof types)[number]> = { name: "Revenue by type", rows: types, id: (t) => t.id, cols: [{ key: "n", head: "Type", value: (t) => t.name }, { key: "v", head: `Revenue (${m.currency})`, num: true, value: (t) => t.value }] };

  // what needs somebody now
  const clipSource = ugc?.live ? ugc : demoUgc(m);
  const seen = new Set(f.days.filter((d) => d.date <= clock.date).map((d) => d.id));
  const waiting = clipSource.clips.filter((c) => c.festival === id && c.status === "new" && c.consent === "given" && (clipSource.live || seen.has(c.dayId ?? ""))).length;
  const next = clashes(m, { from: clock.date, to: clock.date }, clock).find((c) => c.from > clock.min);
  const u18 = all.filter((r) => r.u18 && r.status === "open").length, adult = all.filter((r) => !r.u18 && r.status === "open").length;
  const todo: { icon: IconName; title: string; line: string; to: "safety" | "artists" | "lineup" | "tickets" | "activities"; hot?: boolean }[] = [];
  const calls = live.filter((r) => r.festival === id && !isDone(r)).length;
  if (calls) todo.push({ icon: "alert", title: plural(calls, "report from the app"), line: "Someone needs help now", to: "safety", hot: true });
  if (u18) todo.push({ icon: "shield", title: plural(u18, "open Under 18 report"), line: "Handled apart from the main queue", to: "safety", hot: true });
  if (adult) todo.push({ icon: "alert", title: plural(adult, "open report"), line: `${int(all.filter((r) => !r.u18 && r.status === "open" && r.priority === "high").length)} marked high priority`, to: "safety" });
  if (waiting) todo.push({ icon: "photo", title: `${plural(waiting, "fan clip")} waiting for review`, line: clipSource.live ? "Live from the fan clip server" : "Demo clips", to: "artists" });
  if (next) todo.push({ icon: "lineup", title: `${next.a.artist} against ${next.b.artist}`, line: `${hhmm(next.from)} to ${hhmm(next.to)}, ${int(next.both)} people saved both`, to: "lineup" });
  const held = (["adult", "minor"] as const).flatMap((g) => winners(m, g, clock.date, clock, saved.prizes, saved.checked)).filter((w) => w.state === "hold").length;
  if (held) todo.push({ icon: "flag", title: `${plural(held, "game prize")} on hold`, line: "The winning score looks unusual", to: "activities" });
  const out = m.products.filter((p) => p.soldOut);
  if (out.length) todo.push({ icon: "tickets", title: `${out[0].name} is sold out`, line: "Still shown in the app, marked as sold out", to: "tickets" });
  const allowed = todo.filter((t) => can(saved.role, t.to));

  const flow = (k: Metric) => ({ value: compact(m.total(k, range, clock)), delta: trend((r, c) => m.total(k, r, c), true), spark: spark((x) => m.bucket(k, x, clock)) });
  const g = flow("groups"), s = flow("looks"), c = flow("checkins");
  const presale = range.from < first;

  return (
    <>
      <Kpis>
        {oneDay && isNow
          ? <Kpi label="People active now" value={compact(activeNow)} spark={hourly} delta={{ change: f.days.some((d) => d.date === before) ? activeNow / m.active(before, clock.min) - 1 : null, upIsGood: true, text: f.days.some((d) => d.date === before) ? `than yesterday at ${hhmm(clock.min)}` : `at ${hhmm(clock.min)}` }} />
          : <Kpi label="Most people active at once" value={compact(top.best)} note={top.best ? `${dateInfo(top.d, f).short}, ${hhmm(top.at)}` : "Nothing yet on these dates"} spark={peaks.length > 1 ? peaks.map((p) => p.best) : undefined} />}
        <Kpi label="Check-ins" {...c} />
        <Kpi label="Ticket revenue" value={m.moneyShort(money)} delta={trend((r, k) => m.revenue(r, k), false)} spark={spark((x) => m.revenueIn(x, clock))} onClick={can(saved.role, "tickets") ? () => go("tickets") : undefined} />
        <Kpi label="Stories made" {...s} />
        <Kpi label="Groups formed" {...g} onClick={can(saved.role, "community") ? () => go("community") : undefined} />
        <Kpi label="Open reports" value={int(open.length)} note={open.length ? `${int(high)} high priority, ${int(inRange.length)} in all` : `${int(inRange.length)} in all, none waiting`} onClick={can(saved.role, "safety") ? () => go("safety") : undefined} />
      </Kpis>

      {oneDay && nights.length === 1 ? <NightStrip day={nights[0]} />
        : nights.length && nights.length <= 7 && !presale ? <Nights days={nights} />
        : <PeakLine />}

      <div className="grid three">
        <Panel title="Needs attention" note="As of the dashboard clock">
          {allowed.length ? <ul className="todo">{allowed.map((t) => <li key={t.title}><button onClick={() => go(t.to)} className={t.hot ? "hot" : ""}><Icon name={t.icon} /><span><b>{t.title}</b><em>{t.line}</em></span><Icon name="right" /></button></li>)}</ul> : <p className="empty">Nothing is waiting for your role.</p>}
        </Panel>
        <Panel title="Biggest sets" note="People who tapped “I’m going”" table={setsDef}>
          {sets.length ? <Bars label="Going" limit={7} format={compact} items={sets.map((x) => ({ id: x.id, name: x.artist, tag: oneDay ? `${x.approx ? "~" : ""}${x.time}` : m.long ? m.dayOf(x).tag.slice(4) : `${m.dayOf(x).dow} ${x.approx ? "~" : ""}${x.time}`, value: x.going, tip: [{ label: "going", value: int(x.going), color: "var(--s1)" }, { label: `${x.time} to ${x.end}`, value: m.stage(x.stage) }] }))} /> : <p className="empty">{m.long ? "No concert listed on these dates. The Promenade is open." : "No sets on these dates."}</p>}
        </Panel>
        <Panel title="Revenue by type" note={`${m.money(money)} in this range`} table={typeDef}>
          {money ? <>
            <Split tall label="Revenue" format={m.money} parts={types} />
            <Legend items={types} />
            <dl className="facts">{types.map((t) => <div key={t.id}><dt>{t.name}</dt><dd>{m.money(t.value)}</dd></div>)}</dl>
          </> : <p className="empty">Nothing sold yet on these dates.</p>}
        </Panel>
      </div>
    </>
  );

  function Nights({ days }: { days: typeof nights }) {
    const times = Array.from({ length: 33 }, (_, i) => 840 + i * SLOT);
    const rows = days.map((d) => ({ d, v: times.map((t) => (d.date < clock.date || (d.date === clock.date && t <= clock.min) ? m.active(d.date, t) : null)) }));
    const max = Math.max(1, ...rows.flatMap((r) => r.v.map((x) => x ?? 0)));
    const flat = rows.flatMap((r) => r.v.map((x, i) => ({ d: r.d, t: times[i], x })).filter((x) => x.x !== null));
    const def: TableDef<(typeof flat)[number]> = { name: "People active by night", rows: flat, id: (r) => `${r.d.id}${r.t}`, cols: [{ key: "d", head: "Night", value: (r) => r.d.long }, { key: "t", head: "Time", value: (r) => hhmm(r.t), sort: (r) => r.t }, { key: "x", head: "People active", num: true, value: (r) => r.x ?? 0 }] };
    return (
      <Panel title="Activity, night by night" note="People with the app open, every half hour. All nights share one scale." table={def}>
        <div className="nights">{rows.map(({ d, v }) => {
          const { best: p, at } = peakOf(d.date);
          return <div key={d.id}><h3>{d.long}</h3><p>{p ? `Peak ${compact(p)} at ${hhmm(at)}` : "Still to come"}</p>
            <TimeChart height={140} kind="area" max={max} ticksX={times.map((t) => hhmm(t))} labels={times.map((t) => `${d.tag}, ${hhmm(t)}`)} format={int} axis={compact} summary={`People active on ${d.long}, peak ${int(p)}.`} series={[{ id: "a", name: "People active", color: "var(--s1)", values: v }]} /></div>;
        })}</div>
      </Panel>
    );
  }
  function PeakLine() {
    const list = dates(range).filter((d) => d >= firstDate(f));
    const v = list.map((d) => (d <= clock.date ? peakOf(d).best : null));
    const def: TableDef<{ d: string; v: number }> = { name: "Busiest moment of each day", rows: list.map((d, i) => ({ d, v: v[i] ?? 0 })), id: (r) => r.d, cols: [{ key: "d", head: "Date", value: (r) => r.d }, { key: "v", head: "Most people active at once", num: true, value: (r) => r.v }] };
    return (
      <Panel title="Busiest moment of each day" note={presale ? `Most people with the app open at once. Gates open on ${f.days[0].long}.` : "Most people with the app open at once. Arena festivals stand out."} table={def}>
        <TimeChart height={250} kind={list.length > 12 ? "area" : "columns"} ticksX={list.map((d) => dateInfo(d, f).tick)} labels={list.map((d) => dateInfo(d, f).long)} format={int} axis={compact} summary="Most people active at once, by day." series={[{ id: "p", name: "People active at once", color: "var(--s1)", values: v }]} />
      </Panel>
    );
  }
}
