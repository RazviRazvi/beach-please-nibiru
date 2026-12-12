import { useMemo, useState } from "react";
import type { AppSet } from "../data/types.ts";
import { clashes, type Clash } from "../sim/clashes.ts";
import { dateInfo, hhmm } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Bars, Heatmap, Split } from "../ui/charts.tsx";
import { compact, int, plural } from "../ui/format.ts";
import { DataTable, ExportButton, Kpi, Kpis, Panel, Seg, TablePanel, type TableDef } from "../ui/kit.tsx";

export function Lineup() {
  const { m, clock, range } = useApp();
  const f = m.f;
  const [stage, setStage] = useState("all");
  const [find, setFind] = useState("");
  const rows = useMemo(() => m.setsIn(range).map((s) => ({ ...s, going: m.going(s, clock), date: m.dateOf(s) })), [m, range, clock]);
  type Row = (typeof rows)[number];
  const dow = (s: AppSet) => (m.long ? m.dayOf(s).tag.slice(4) : m.dayOf(s).dow);
  const clash = useMemo(() => clashes(m, range, clock), [m, range, clock]);
  const days = f.days.filter((d) => d.date >= range.from && d.date <= range.to && (m.long || rows.some((s) => s.day === d.id)));

  if (!rows.length) return <section className="panel"><p className="empty">{m.long && range.to >= f.days[0].date && range.from <= f.days[f.days.length - 1].date ? "No concert is listed on these dates yet. The Promenade is open. " : "No sets on these dates. "}The line-up runs {dateInfo(f.days[0].date, f).long} to {dateInfo(f.days[f.days.length - 1].date, f).long}.</p></section>;

  // planned crowd per stage and hour: people going to each set, weighted by how much of the hour it fills
  const h0 = Math.floor(Math.min(...rows.map((s) => s.from)) / 60), h1 = Math.ceil(Math.max(...rows.map((s) => s.to)) / 60);
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const crowd = (day: string, st: string, h: number) => {
    const on = rows.filter((s) => s.day === day && s.stage === st && s.from < h * 60 + 60 && s.to > h * 60);
    return { value: Math.round(on.reduce((n, s) => n + (s.going * (Math.min(s.to, h * 60 + 60) - Math.max(s.from, h * 60))) / 60, 0)), names: on.map((s) => s.artist).join(", ") };
  };
  // up to a week: every hour of every night. Longer: one column per day.
  const byDay = days.length > 7;
  const crowdDay = (day: string, st: string) => { const on = rows.filter((s) => s.day === day && s.stage === st).sort((a, b) => b.going - a.going); return { value: on[0]?.going ?? 0, names: on.map((s) => s.artist).join(", ") }; };
  const cols = byDay ? days.map((d) => d.tag) : hours.map((h) => hhmm(h * 60));
  const heads = byDay ? days.map((d, i) => (days.length < 16 || i === 0 || (d.dow === "Mon" && i > 3) ? `${d.num}${i === 0 || Number(d.num) < 8 ? ` ${d.long.split(" ")[2].slice(0, 3)}` : ""}` : "")) : undefined;
  const heat = byDay
    ? f.stages.map((st) => { const cells = days.map((d) => crowdDay(d.id, st.id)); return { id: st.id, group: "", first: false, name: st.name, values: cells.map((c) => c.value), notes: cells.map((c) => c.names) }; })
    : days.flatMap((d) => f.stages.filter((st) => rows.some((s) => s.day === d.id && s.stage === st.id)).map((st, i) => {
        const cells = hours.map((h) => crowd(d.id, st.id, h));
        return { id: `${d.id}-${st.id}`, group: d.tag, first: i === 0, name: st.name, values: cells.map((c) => c.value), notes: cells.map((c) => c.names) };
      }));
  const heatRows = heat.flatMap((r) => r.values.map((v, i) => ({ id: `${r.id}-${i}`, day: byDay ? cols[i] : r.group, stage: r.name, hour: byDay ? "All night" : cols[i], h: i, v, on: r.notes[i] })).filter((x) => x.v));
  const heatDef: TableDef<(typeof heatRows)[number]> = { name: byDay ? "Planned crowd by stage and day" : "Planned crowd by stage and hour", rows: heatRows, id: (r) => r.id, cols: [
    { key: "d", head: "Day", value: (r) => r.day, sort: (r) => (byDay ? r.h : r.day) }, { key: "s", head: "Stage", value: (r) => r.stage }, ...(byDay ? [] : [{ key: "h", head: "Hour", value: (r: (typeof heatRows)[number]) => r.hour, sort: (r: (typeof heatRows)[number]) => r.h }]), { key: "v", head: "People planning to be there", num: true, value: (r) => r.v }, { key: "o", head: "On stage", value: (r) => r.on }] };

  const byArtist = [...rows.reduce((map, s) => { const a = map.get(s.artist) ?? { id: s.artist, name: s.artist, value: 0, sets: 0, event: s.event }; a.value += s.going; a.sets++; return map.set(s.artist, a); }, new Map<string, { id: string; name: string; value: number; sets: number; event: boolean }>()).values()].sort((a, b) => b.value - a.value);
  const artistDef: TableDef<(typeof byArtist)[number]> = { name: "Most saved artists", rows: byArtist, id: (r) => r.id, cols: [{ key: "n", head: "Artist", value: (r) => r.name }, { key: "s", head: "Sets", num: true, value: (r) => r.sets }, { key: "v", head: "Saves", num: true, value: (r) => r.value }] };

  const clashDef: TableDef<Clash> = { name: "Clashes that split the crowd", rows: clash, id: (c) => c.id, cols: [
    { key: "when", head: "When", value: (c) => `${dow(c.a)} ${hhmm(c.from)}`, sort: (c) => `${c.a.day}${String(c.from).padStart(5, "0")}`, cell: (c) => <span className="nw">{dow(c.a)} {hhmm(c.from)}</span> },
    { key: "a", head: "Bigger set", value: (c) => c.a.artist, cell: (c) => <><b><i className="sw s1" />{c.a.artist}</b><small>{m.stage(c.a.stage)}</small></> },
    { key: "b", head: "Other set", value: (c) => c.b.artist, cell: (c) => <><b><i className="sw s2" />{c.b.artist}</b><small>{m.stage(c.b.stage)}</small></> },
    { key: "ga", head: "Going to bigger set", num: true, fileOnly: true, value: (c) => c.goingA }, { key: "gb", head: "Going to other set", num: true, fileOnly: true, value: (c) => c.goingB },
    { key: "split", head: "Going", noSort: true, width: "26%", value: (c) => `${Math.round((c.goingA / (c.goingA + c.goingB)) * 100)}/${100 - Math.round((c.goingA / (c.goingA + c.goingB)) * 100)}`, cell: (c) => <div className="versus"><span>{int(c.goingA)}</span><span>{int(c.goingB)}</span><Split label={`${c.a.artist} against ${c.b.artist}`} format={int} parts={[{ id: "a", name: c.a.artist, value: c.goingA, color: "var(--s1)" }, { id: "b", name: c.b.artist, value: c.goingB, color: "var(--s2)" }]} /></div> },
    { key: "o", head: "Overlap, min", num: true, value: (c) => c.overlap }, { key: "both", head: "Saved both", num: true, value: (c) => c.both },
  ] };

  const shown = rows.filter((s) => (stage === "all" || s.stage === stage) && s.artist.toLowerCase().includes(find.trim().toLowerCase()));
  const setDef: TableDef<Row> = { name: "All sets", rows: shown, id: (s) => s.id, cols: [
    { key: "artist", head: "Artist", value: (s) => s.artist, cell: (s) => <><b>{s.artist}</b>{s.headliner && <span className="tag accent">{s.event ? "Festival night" : "Headliner"}</span>}</> },
    { key: "when", head: "When", value: (s) => `${dow(s)} ${s.approx ? "~" : ""}${s.time} to ${s.end}`, sort: (s) => `${s.day}${String(s.from).padStart(5, "0")}` },
    { key: "stage", head: "Stage", value: (s) => m.stage(s.stage) }, { key: "genre", head: "Genre", value: (s) => s.genre ?? "–" },
    { key: "status", head: "Status", value: (s) => (s.date < clock.date || (s.date === clock.date && s.to <= clock.min) ? "Played" : s.date === clock.date && s.from <= clock.min ? "On now" : "To come"), sort: (s) => `${s.date}${String(s.from).padStart(5, "0")}` },
    { key: "going", head: "Going", num: true, value: (s) => s.going },
  ] };
  const saves = rows.reduce((n, s) => n + s.going, 0), big = [...rows].sort((a, b) => b.going - a.going)[0];
  const worst = clash[0];

  return (
    <>
      <Kpis>
        <Kpi label="People with a plan" value={compact(m.plans(clock))} note={`Saved at least one set, whole ${f.word}`} />
        <Kpi label="Saves in this range" value={compact(saves)} note={`${plural(rows.length, "set")} over ${plural(days.length, "day")}`} />
        <Kpi label="Biggest set" value={compact(big.going)} note={`${big.artist}, ${dow(big)} ${big.time}`} />
        <Kpi label="Sharpest clash" value={worst ? compact(worst.both) : "–"} note={worst ? `saved both ${worst.a.artist} and ${worst.b.artist}` : "No overlapping sets"} />
      </Kpis>
      <Panel title={heatDef.name} note={byDay ? "The biggest set each stage has on each day. Use the arrow keys to move between days." : "Where people who saved sets plan to be. Use the arrow keys to move between hours."} table={heatDef}>
        <Heatmap caption={heatDef.name} cols={cols} heads={heads} rows={heat} format={compact} unit="people" />
      </Panel>
      <div className="grid wide-left">
        <section className="panel">
          <header><div><h2>Clashes that split the crowd</h2><p>Sets on different stages at the same time, most people torn first.</p></div><div className="panel-act"><ExportButton def={clashDef} small /></div></header>
          <DataTable def={clashDef} page={8} empty="No overlapping sets in this range." />
        </section>
        <Panel title="Most saved artists" note="Every set they play in this range" table={artistDef}>
          <Bars label="saves" limit={14} format={compact} items={byArtist.map((a) => ({ ...a, tag: a.sets > 1 ? `${a.sets} ${a.event ? "nights" : "sets"}` : undefined, tip: [{ label: `saves, ${plural(a.sets, "set")}`, value: int(a.value), color: "var(--s1)" }] }))} />
        </Panel>
      </div>
      <TablePanel title="All sets" note={m.long ? "Arena festivals show when the night opens. Their acts and hours come later." : "A time marked ~ differs between published sources or is an estimate."} def={setDef} sort={{ key: "when", desc: false }} page={14} empty="No set matches."
        filters={<><input className="search" type="search" placeholder="Find an artist" aria-label="Find an artist" value={find} onChange={(e) => setFind(e.target.value)} /><Seg label="Stage" value={stage} onChange={setStage} options={[{ id: "all", name: "All stages" }, ...f.stages.map((s) => ({ id: s.id, name: s.name }))]} /></>} />
    </>
  );
}
