import { useMemo } from "react";
import { app } from "../data/app.ts";
import type { Metric } from "../sim/model.ts";
import { buckets, dateInfo, isLong } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Bars, Legend, Steps, TimeChart } from "../ui/charts.tsx";
import { compact, int, pct } from "../ui/format.ts";
import { Kpi, Kpis, Panel, type TableDef } from "../ui/kit.tsx";
import { Leaderboard } from "./Leaderboard.tsx";
import { useTrend } from "./trend.ts";

type Item = { id: string; name: string; value: number; xp?: number };
const itemDef = (name: string, what: string, rows: Item[], xp = false): TableDef<Item> => ({ name, rows, id: (r) => r.id, cols: [
  { key: "n", head: "Name", value: (r) => r.name }, { key: "v", head: what, num: true, value: (r) => r.value }, ...(xp ? [{ key: "x", head: "XP each", num: true, value: (r: Item) => r.xp ?? 0 }, { key: "t", head: "XP given", num: true, value: (r: Item) => (r.xp ?? 0) * r.value }] : [])] });

export function Activities() {
  const { m, clock, range } = useApp();
  const b = useMemo(() => buckets(range, m.f, clock), [range, m, clock]);
  const wk = useMemo(() => buckets(range, m.f, clock, true), [range, m, clock]);
  const { trend, spark } = useTrend(b);
  const t = (k: Metric) => m.total(k, range, clock);
  const levels = useMemo(() => m.levels(range.to, clock), [m, range.to, clock]);
  const players = levels.reduce((n, l) => n + l.people, 0), top = levels[levels.length - 1];
  const tasks = m.items("tasks", range, clock).map((x) => ({ ...x, xp: m.xpPer("tasks", x.id) }));
  const games = m.items("games", range, clock).map((x) => ({ ...x, xp: m.xpPer("games", x.id), tag: app.games.find((g) => g.id === x.id)?.group === "picks" ? "Festival Picks" : "Arcade" }));
  const looks = m.items("looks", range, clock), filters = m.items("filters", range, clock).filter((x) => x.value > 0), shares = m.items("shares", range, clock);
  const words = m.items("wordle", range, clock), played = words.reduce((n, w) => n + w.value, 0);
  const solved = played - words[6].value, avg = solved ? words.slice(0, 6).reduce((n, w, i) => n + w.value * (i + 1), 0) / solved : 0;
  const xp = wk.map((x) => ({ x, tasks: m.xpIn(x, clock, "tasks"), games: m.xpIn(x, clock, "games") }));
  const xpDef: TableDef<(typeof xp)[number]> = { name: "XP given out", rows: xp.filter((r) => !r.x.future), id: (r) => r.x.key, cols: [{ key: "t", head: "When", value: (r) => (range.from === range.to || isLong(range) ? r.x.label : r.x.date), sort: (r) => `${r.x.date}${String(r.x.a).padStart(2, "0")}` }, { key: "a", head: "XP from tasks", num: true, value: (r) => r.tasks }, { key: "g", head: "XP from games", num: true, value: (r) => r.games }] };
  const levelDef: TableDef<(typeof levels)[number]> = { name: `${m.passName} levels`, rows: levels, id: (l) => String(l.level), cols: [{ key: "l", head: "Level", num: true, value: (l) => l.level }, { key: "n", head: "Reward", value: (l) => l.name }, { key: "x", head: "XP needed", num: true, value: (l) => l.xp }, { key: "p", head: "People", num: true, value: (l) => l.people }] };
  const series = [{ id: "tasks", name: "Tasks", color: "var(--s1)", values: xp.map((r) => (r.x.future ? null : r.tasks)) }, { id: "games", name: "Arcade games", color: "var(--s2)", values: xp.map((r) => (r.x.future ? null : r.games)) }];
  const none = <p className="empty">Nothing yet on these dates.</p>;
  const asOf = range.to < clock.date ? `at the end of ${dateInfo(range.to, m.f).long}` : "now";

  return (
    <>
      <Kpis>
        <Kpi label="XP given out" value={compact(m.xp(range, clock))} delta={trend((r, c) => m.xp(r, c), true)} spark={spark((x) => m.xpIn(x, clock, "tasks") + m.xpIn(x, clock, "games"))} />
        <Kpi label="Tasks finished" value={compact(t("tasks"))} delta={trend((r, c) => m.total("tasks", r, c), true)} spark={spark((x) => m.bucket("tasks", x, clock))} />
        <Kpi label="Games played" value={compact(t("games"))} delta={trend((r, c) => m.total("games", r, c), true)} spark={spark((x) => m.bucket("games", x, clock))} />
        <Kpi label="Stories made" value={compact(t("looks"))} delta={trend((r, c) => m.total("looks", r, c), true)} spark={spark((x) => m.bucket("looks", x, clock))} />
        <Kpi label={`Finished the ${m.passName}`} value={players ? compact(top.people) : "–"} note={players ? `${pct(top.people / players)} of ${compact(players)} players` : "Starts when the gates open"} />
      </Kpis>
      <div className="grid two">
        <Panel title={`${m.passName} levels`} note={players ? `People on each level, ${asOf}` : "Starts when the gates open"} table={levelDef}>
          {players ? <Steps label="people" format={compact} height={230} items={levels.map((l) => ({ id: String(l.level), tick: l.level ? `L${l.level}` : "None", title: l.level ? `Level ${l.level}: ${l.name}, from ${int(l.xp)} XP` : l.name, value: l.people, muted: !l.level }))} /> : none}
        </Panel>
        <Panel title="XP given out" note={isLong(range) ? "By week. Festival Picks games pay as tasks and are counted once" : "Festival Picks games pay as tasks and are counted once"} table={xpDef} actions={<Legend items={series} />}>
          {m.xp(range, clock) ? <TimeChart kind="columns" height={230} ticksX={wk.map((x) => x.tick)} labels={wk.map((x) => x.label)} format={int} axis={compact} summary="XP given out, from tasks and from arcade games." series={series} /> : none}
        </Panel>
        <Panel title="Tasks finished" note="The eight daily tasks" table={itemDef("Tasks finished", "Finished", tasks, true)}>{t("tasks") ? <Bars label="finished" format={compact} items={tasks.map((x) => ({ ...x, tag: `${x.xp} XP` }))} /> : none}</Panel>
        <Panel title="Games played" table={itemDef("Games played", "Plays", games, true)}>{t("games") ? <Bars label="plays" format={compact} items={games} /> : none}</Panel>
      </div>
      <Leaderboard />
      <div className="grid three">
        <Panel title="Festival Wordle" note={played ? `${int(played)} rounds. ${pct(solved / played)} solved, ${avg.toFixed(1)} tries on average` : "Word of the night"} table={itemDef("Festival Wordle tries", "Rounds", words.map((w, i) => ({ ...w, name: i === 6 ? w.name : `Solved in ${w.name}` })))}>
          {played ? <Steps label="rounds" format={compact} height={240} items={words.map((w, i) => ({ id: w.id, tick: i === 6 ? "Missed" : w.name, title: i === 6 ? "Not solved" : `Solved in ${w.name}`, value: w.value, muted: i === 6 }))} /> : none}
        </Panel>
        <Panel title="Story looks" note="Stories made with each look" table={itemDef("Story looks", "Stories", looks)}>{t("looks") ? <Bars label="stories" format={compact} items={looks} /> : none}</Panel>
        <Panel title="Artist filters" note={m.id === "nb" ? "From last summer’s NIBIRU Arena nights, 2026" : `Suggested from photos taken at the ${m.stage("main")}`} table={itemDef("Artist filters", "Stories", filters)}>
          {filters.length ? <Bars label="stories" limit={9} format={compact} items={filters.map((x) => ({ ...x, tag: / \d{4}$/.test(x.name) ? undefined : m.namedFilter(x.name) ?? undefined, tip: [{ label: "stories", value: int(x.value), color: "var(--s1)" }, { label: "filter", value: m.namedFilter(x.name) ?? app.artistFilters.generic }] }))} /> : none}
        </Panel>
      </div>
      <Panel title="Where stories went" note={t("looks") ? `${pct(shares.reduce((n, s) => n + s.value, 0) / t("looks"))} of stories were shared or saved` : undefined} table={itemDef("Where stories went", "Stories", shares)}>{t("shares") ? <Bars label="stories" format={compact} items={shares} /> : none}</Panel>
    </>
  );
}
