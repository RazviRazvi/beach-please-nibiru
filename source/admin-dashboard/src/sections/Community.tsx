import { useMemo } from "react";
import { app } from "../data/app.ts";
import type { Metric } from "../sim/model.ts";
import { between } from "../sim/rng.ts";
import { buckets, isLong } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Bars, Meter, TimeChart } from "../ui/charts.tsx";
import { compact, int, pct } from "../ui/format.ts";
import { Kpi, Kpis, Note, Panel, TablePanel, type TableDef } from "../ui/kit.tsx";
import { useTrend } from "./trend.ts";

const CHARTS: { k: Metric; title: string; note: string }[] = [
  { k: "groups", title: "Groups formed", note: "New groups, two people or more" },
  { k: "matches", title: "Discover matches", note: "Both people liked each other, 18+ only" },
  { k: "connects", title: "Wristband connects", note: "Friends added face to face" },
  { k: "messages", title: "Chat messages", note: "Counted, never read here" },
  { k: "requests", title: "Friend requests", note: "Sent from a profile or a group" },
  { k: "groupMatches", title: "Group Matches", note: "Two groups joined in one chat" },
];
export function Community() {
  const { id, m, clock, range } = useApp();
  const b = useMemo(() => buckets(range, m.f, clock), [range, m, clock]);
  const wk = useMemo(() => buckets(range, m.f, clock, true), [range, m, clock]);
  const { trend, spark } = useTrend(b);
  const t = (k: Metric) => m.total(k, range, clock);
  const kpi = (label: string, k: Metric) => <Kpi label={label} value={compact(t(k))} delta={trend((r, c) => m.total(k, r, c), true)} spark={spark((x) => m.bucket(k, x, clock))} />;
  const methods = m.items("connects", range, clock);
  const yes = [
    { name: "Friend requests accepted", of: "requests" as Metric, yes: "accepted" as Metric, a: "sent", b: "accepted" },
    { name: "Group Match requests matched", of: "groupRequests" as Metric, yes: "groupMatches" as Metric, a: "requests", b: "matched" },
    { name: "Likes that were mutual", of: "likes" as Metric, yes: "matches" as Metric, a: "likes", b: "mutual matches" },
  ].map((x) => ({ ...x, n: t(x.of), k: t(x.yes) }));
  const yesDef: TableDef<(typeof yes)[number]> = { name: "How often it becomes a yes", rows: yes, id: (r) => r.name, cols: [{ key: "n", head: "Step", value: (r) => r.name }, { key: "o", head: "Started", num: true, value: (r) => r.n }, { key: "y", head: "Became a yes", num: true, value: (r) => r.k }, { key: "s", head: "Share", num: true, value: (r) => (r.n ? pct(r.k / r.n) : "–"), sort: (r) => (r.n ? r.k / r.n : 0) }] };
  const methodDef: TableDef<(typeof methods)[number]> = { name: "How friends connect", rows: methods, id: (r) => r.id, cols: [{ key: "n", head: "Way", value: (r) => r.name }, { key: "v", head: "Connects", num: true, value: (r) => r.value }] };
  const factor = Math.max(0.15, Math.min(1.6, t("messages") / (m.people(clock.date) * 10 || 1)));
  const groups = app.groups.map((g) => ({ ...g, members: 3 + Math.floor(between(`gm|${id}|${g.id}`, 0, 6)), sets: 2 + Math.floor(between(`gs|${id}|${g.id}`, 0, 7)), score: Math.round(between(`gx|${id}|${g.id}`, 52, 96)), messages: Math.round(between(`gt|${id}|${g.id}`, 90, 460) * factor) }));
  const groupDef: TableDef<(typeof groups)[number]> = { name: "Busiest groups", rows: groups, id: (g) => g.id, cols: [{ key: "n", head: "Group", value: (g) => g.name, cell: (g) => <b>{g.name}</b> }, { key: "h", head: "Home", value: (g) => g.home }, { key: "m", head: "People", num: true, value: (g) => g.members }, { key: "s", head: "Shared sets", num: true, value: (g) => g.sets }, { key: "x", head: "Group score", num: true, value: (g) => g.score }, { key: "t", head: "Messages", num: true, value: (g) => g.messages }] };
  const future = range.from > clock.date;

  return (
    <>
      <Kpis>{kpi("Groups formed", "groups")}{kpi("Discover matches", "matches")}{kpi("Wristband connects", "connects")}{kpi("Chats started", "chats")}{kpi("Friend requests", "requests")}</Kpis>
      <div className="grid three">
        {CHARTS.map((c) => {
          const rows = wk.filter((x) => !x.future).map((x) => ({ x, v: m.bucket(c.k, x, clock) }));
          const def: TableDef<(typeof rows)[number]> = { name: c.title, rows, id: (r) => r.x.key, cols: [{ key: "t", head: "When", value: (r) => (range.from === range.to || isLong(range) ? r.x.label : r.x.date), sort: (r) => `${r.x.date}${String(r.x.a).padStart(2, "0")}` }, { key: "v", head: c.title, num: true, value: (r) => r.v }] };
          return <Panel key={c.k} title={c.title} note={isLong(range) ? `${c.note}, by week` : c.note} table={def}>{future ? <p className="empty">Still to come.</p> : <TimeChart kind="columns" height={150} ticksX={wk.map((x) => x.tick)} labels={wk.map((x) => x.label)} format={int} axis={compact} summary={`${c.title}: ${int(t(c.k))} in this range.`} series={[{ id: c.k, name: c.title, color: "var(--s1)", values: wk.map((x) => (x.future ? null : m.bucket(c.k, x, clock))) }]} />}</Panel>;
        })}
      </div>
      <div className="grid wide-right">
        <div className="stack">
          <Panel title="How often it becomes a yes" table={yesDef}><ul className="meters">{yes.map((y) => <Meter key={y.name} name={y.name} share={y.n ? y.k / y.n : 0} figure={y.n ? pct(y.k / y.n) : "–"} tip={[{ label: y.a, value: int(y.n) }, { label: y.b, value: int(y.k), color: "var(--s1)" }]} />)}</ul></Panel>
          <Panel title="How friends connect" note="Both people confirm every connect" table={methodDef}><Bars label="connects" format={compact} items={methods} /></Panel>
        </div>
        <div className="stack">
          <TablePanel title="Busiest groups" note="Example groups from the app sketch, with simulated numbers" def={groupDef} sort={{ key: "t", desc: true }} />
          <Note icon="shield"><b>Under 18 wristbands: {int(t("connectsU18"))} connects in this range, every one face to face.</b> They never appear in Discover and cannot be matched with new groups, so the matches above are 18+ only. Only totals are shown for Under 18.</Note>
        </div>
      </div>
    </>
  );
}
