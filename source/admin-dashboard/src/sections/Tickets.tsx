import { useMemo } from "react";
import { app } from "../data/app.ts";
import { buckets } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Bars, Legend, Split, TimeChart } from "../ui/charts.tsx";
import { compact, int } from "../ui/format.ts";
import { Kpi, Kpis, Note, Panel, TablePanel, type TableDef } from "../ui/kit.tsx";
import { useTrend } from "./trend.ts";

export function Tickets() {
  const { id, m, clock, range } = useApp();
  const b = useMemo(() => buckets(range, m.f, clock), [range, m, clock]);
  const { trend, spark } = useTrend(b);
  const leaves = m.leaves("tickets");
  const sold = m.products.map((p, i) => ({ ...p, kind: m.typeOf(p), sold: m.leafTotal("tickets", leaves[i], range, clock) })).map((p) => ({ ...p, revenue: p.sold * p.price }));
  const types = m.typeNames.map((t, i) => ({ ...t, color: `var(--s${i + 1})`, sold: sold.filter((p) => p.kind === t.id).reduce((n, p) => n + p.sold, 0), value: sold.filter((p) => p.kind === t.id).reduce((n, p) => n + p.revenue, 0) }));
  const total = types.reduce((n, t) => n + t.value, 0);
  const countOf = (kind: string) => (r: typeof range, c: typeof clock) => m.products.reduce((n, p, i) => (m.typeOf(p) === kind ? n + m.leafTotal("tickets", leaves[i], r, c) : n), 0);
  const time = b.map((x) => ({ x, v: types.map((t) => m.revenueIn(x, clock, t.id)) }));
  const timeDef: TableDef<(typeof time)[number]> = { name: "Revenue over time", rows: time.filter((r) => !r.x.future), id: (r) => r.x.key, cols: [
    { key: "t", head: range.from === range.to ? "Hour" : "Date", value: (r) => (range.from === range.to ? r.x.label : r.x.date), sort: (r) => `${r.x.date}${String(r.x.a).padStart(2, "0")}` },
    ...types.map((t, i) => ({ key: t.id, head: `${t.name} (${m.currency})`, num: true, value: (r: (typeof time)[number]) => r.v[i] })), { key: "sum", head: `Total (${m.currency})`, num: true, value: (r) => r.v.reduce((a, c) => a + c, 0) }] };
  const prodDef: TableDef<(typeof sold)[number]> = { name: "Products sold", rows: sold, id: (p) => p.id, cols: [
    { key: "n", head: "Product", value: (p) => p.name, cell: (p) => <><b>{p.name}</b>{p.soldOut && <span className="tag none">Sold out</span>}</> },
    { key: "k", head: "Type", value: (p) => types.find((t) => t.id === p.kind)!.name },
    { key: "p", head: `Price (${m.currency})`, num: true, value: (p) => p.price, cell: (p) => <>{p.from ? "from " : ""}{m.money(p.price)}</> },
    { key: "src", head: "Price source", value: (p) => (p.example ? "Example price in the app" : p.from ? "Starting price" : "App price") },
    { key: "s", head: "Sold", num: true, value: (p) => p.sold }, { key: "r", head: `Revenue (${m.currency})`, num: true, value: (p) => p.revenue, cell: (p) => <>{m.money(p.revenue)}</> }] };
  const tops = m.items("topups", range, clock).map((t, i) => ({ ...t, lei: t.value * m.topups[i] }));
  const lei = tops.reduce((n, t) => n + t.lei, 0);
  const topDef: TableDef<(typeof tops)[number]> = { name: id === "nb" ? "NIBIRU card top-ups" : "Wristband top-ups", rows: tops, id: (t) => t.id, cols: [{ key: "n", head: "Amount", value: (t) => t.name, noSort: true }, { key: "v", head: "Top-ups", num: true, value: (t) => t.value }, { key: "l", head: "Loaded (lei)", num: true, value: (t) => t.lei }] };
  const empty = range.from > clock.date;

  return (
    <>
      <Kpis>
        <Kpi label="Revenue" value={m.moneyShort(total)} delta={trend((r, c) => m.revenue(r, c), false)} spark={spark((x) => m.revenueIn(x, clock))} />
        {types.map((t) => <Kpi key={t.id} label={`${t.name} sold`} value={compact(t.sold)} delta={trend(countOf(t.id), false)} spark={spark((x) => m.products.reduce((n, p, i) => (m.typeOf(p) === t.id ? n + m.leafIn("tickets", leaves[i], x, clock) : n), 0))} />)}
        <Kpi label={id === "nb" ? "Loaded on NIBIRU cards" : "Loaded on wristbands"} value={`${compact(lei)} lei`} note="Visitors’ money, not counted as revenue" />
      </Kpis>
      {id === "nb" && <Note>Sales use today’s online prices. NIBIRU raises them in steps (the Promenade goes to 35 lei from 24 July), and concerts start from the price shown, so real revenue would be higher.</Note>}
      <Panel title="Revenue over time" note={`By type, ${range.from === range.to ? "hour by hour" : "day by day"}`} table={timeDef} actions={<Legend items={types} />}>
        {empty ? <p className="empty">Nothing sold yet on these dates.</p> : <TimeChart kind="columns" height={260} ticksX={b.map((x) => x.tick)} labels={b.map((x) => (range.from === range.to ? x.label : x.label))} format={m.money} axis={m.moneyShort} summary={`Revenue by type, ${m.money(total)} in total.`} series={types.map((t, i) => ({ id: t.id, name: t.name, color: t.color, values: time.map((r) => (r.x.future ? null : r.v[i])) }))} />}
      </Panel>
      <div className="grid wide-left">
        <TablePanel title="Products" note={app.shops[id].note} def={prodDef} sort={{ key: "r", desc: true }} page={20} />
        <div className="stack">
          <Panel title="Where the money comes from" note={`${m.money(total)} in this range`}>
            {total ? <><Split tall label="Revenue" format={m.money} parts={types} /><Legend items={types} /><dl className="facts">{types.map((t) => <div key={t.id}><dt>{t.name}</dt><dd>{m.money(t.value)}</dd></div>)}</dl></> : <p className="empty">Nothing sold yet.</p>}
          </Panel>
          <Panel title={id === "nb" ? "NIBIRU card top-ups" : "Wristband top-ups"} note={`${int(tops.reduce((n, t) => n + t.value, 0))} top-ups, ${int(lei)} lei in all`} table={topDef}>
            <Bars keepOrder label="top-ups" format={compact} items={tops.map((t) => ({ ...t, tip: [{ label: "top-ups", value: int(t.value), color: "var(--s1)" }, { label: "loaded", value: `${int(t.lei)} lei` }] }))} />
          </Panel>
        </div>
      </div>
    </>
  );
}
