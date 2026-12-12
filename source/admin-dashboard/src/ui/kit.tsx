import { useId, useMemo, useState, type ReactNode } from "react";
import { useApp } from "../store.ts";
import { Spark } from "./charts.tsx";
import { download, toCsv, type Cell } from "./csv.ts";
import { Icon } from "./icons.tsx";
import { int } from "./format.ts";

/* ───────────── tables ───────────── */
export interface Col<T> { key: string; head: string; num?: boolean; value: (r: T) => Cell; cell?: (r: T) => ReactNode; sort?: (r: T) => Cell; noSort?: boolean; width?: string; /** only in the CSV file, not on screen */ fileOnly?: boolean }
export interface TableDef<T> { name: string; cols: Col<T>[]; rows: T[]; id: (r: T) => string; source?: string }

export function ExportButton<T>({ def, small }: { def: TableDef<T>; small?: boolean }) {
  const { id, range, log, toast } = useApp();
  const run = () => {
    const file = `festival-${def.source === "live" ? "live" : "demo"}-${id}-${def.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${range.from}${range.to === range.from ? "" : `-to-${range.to}`}.csv`;
    download(file, toCsv(def.cols.map((c) => c.head), def.rows.map((r) => def.cols.map((c) => c.value(r))), def.source === "live" ? "fan clip server" : "simulated demo data"));
    log("Exported a table", `${def.name}, ${int(def.rows.length)} rows`);
    toast(`Saved ${file}`);
  };
  return <button className="btn quiet sm" onClick={run} disabled={!def.rows.length} aria-label={`Export ${def.name} as CSV`} title="Export as CSV"><Icon name="download" /><span className={small ? "fold" : ""}>{small ? "CSV" : "Export CSV"}</span></button>;
}

export function DataTable<T>({ def, sort: initial, page = 12, empty = "Nothing in this range.", rowClass }: { def: TableDef<T>; sort?: { key: string; desc: boolean }; page?: number; empty?: string; rowClass?: (r: T) => string }) {
  const [sort, setSort] = useState(initial ?? null);
  const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    const col = sort && def.cols.find((c) => c.key === sort.key);
    if (!col) return def.rows;
    const by = col.sort ?? col.value;
    return [...def.rows].sort((a, b) => { const x = by(a), y = by(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (sort!.desc ? -1 : 1); });
  }, [def, sort]);
  if (!def.rows.length) return <p className="empty">{empty}</p>;
  const cols = def.cols.filter((c) => !c.fileOnly);
  const shown = all ? rows : rows.slice(0, page);
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <caption className="sr">{def.name}</caption>
          <thead><tr>{cols.map((c) => {
            const on = sort?.key === c.key;
            return <th key={c.key} scope="col" className={c.num ? "num" : ""} style={{ width: c.width }} aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined}>
              {c.noSort ? c.head : <button onClick={() => setSort({ key: c.key, desc: on ? !sort.desc : !!c.num })}>{c.head}<Icon name={on ? (sort.desc ? "down" : "up") : "sort"} /></button>}
            </th>;
          })}</tr></thead>
          <tbody>{shown.map((r) => <tr key={def.id(r)} className={rowClass?.(r)}>{cols.map((c) => <td key={c.key} className={c.num ? "num" : ""}>{c.cell ? c.cell(r) : typeof c.value(r) === "number" ? int(c.value(r) as number) : c.value(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {rows.length > page && <button className="more" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${int(rows.length)}`}</button>}
    </>
  );
}

/* ───────────── panels ───────────── */
/** A chart or list with a title. Given `table`, it can be read as a table and exported. */
export function Panel<T>({ title, note, table, children, className = "", actions, sort }: { title: string; note?: ReactNode; table?: TableDef<T>; children: ReactNode; className?: string; actions?: ReactNode; sort?: { key: string; desc: boolean } }) {
  const [asTable, setAsTable] = useState(false);
  const h = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={h}>
      <header>
        <div><h2 id={h}>{title}</h2>{note && <p>{note}</p>}</div>
        <div className="panel-act">
          {actions}
          {table && <button className="btn quiet sm" aria-label={`Show ${title} as a ${asTable ? "chart" : "table"}`} title={asTable ? "Show as a chart" : "Show as a table"} onClick={() => setAsTable(!asTable)}><Icon name={asTable ? "chart" : "table"} /><span className="fold">{asTable ? "Chart" : "Table"}</span></button>}
          {table && <ExportButton def={table} small />}
        </div>
      </header>
      {asTable && table ? <DataTable def={table} page={14} sort={sort} /> : children}
    </section>
  );
}
/** A panel whose content is a table. */
export function TablePanel<T>({ title, note, def, className = "", filters, ...rest }: { title: string; note?: ReactNode; def: TableDef<T>; className?: string; filters?: ReactNode; sort?: { key: string; desc: boolean }; page?: number; empty?: string; rowClass?: (r: T) => string }) {
  const h = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={h}>
      <header><div><h2 id={h}>{title}</h2>{note && <p>{note}</p>}</div><div className="panel-act">{filters}<ExportButton def={def} small /></div></header>
      <DataTable def={def} {...rest} />
    </section>
  );
}

/* ───────────── stat tiles ───────────── */
export interface Delta { change: number | null; text: string; upIsGood?: boolean }
export function Kpi({ label, value, delta, spark, note, onClick }: { label: string; value: string; delta?: Delta; spark?: number[]; note?: string; onClick?: () => void }) {
  const d = delta?.change;
  const tone = d == null || Math.abs(d) < 0.005 || delta?.upIsGood === undefined ? "flat" : d > 0 === delta.upIsGood ? "good" : "bad";
  return (
    <div className="kpi">
      <div className="kpi-label">{onClick ? <button onClick={onClick}>{label}<Icon name="right" /></button> : label}</div>
      <div className="kpi-main"><span className="kpi-value">{value}</span>{spark && <Spark values={spark} />}</div>
      <div className="kpi-foot">
        {d != null && <span className={`delta ${tone}`}><Icon name={Math.abs(d) < 0.005 ? "flat" : d > 0 ? "up" : "down"} />{d > 0 ? "+" : d < 0 ? "−" : ""}{Math.abs(d) >= 10 ? ">999" : Math.round(Math.abs(d) * 100)}%</span>}
        <span>{delta ? delta.text : note}</span>
      </div>
    </div>
  );
}
export const Kpis = ({ children }: { children: ReactNode }) => <div className="kpis">{children}</div>;

const STATUS = { open: ["serious", "alert", "Open"], review: ["warning", "eye", "In review"], resolved: ["good", "check", "Resolved"], new: ["warning", "clock", "Waiting"], approved: ["good", "check", "Approved"], featured: ["info", "send", "Posted"], rejected: ["none", "x", "Declined"] } as const;
export function StatusTag({ s }: { s: keyof typeof STATUS }) {
  const [tone, icon, text] = STATUS[s];
  return <span className={`tag ${tone}`}><Icon name={icon} />{text}</span>;
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; name: string; count?: number; disabled?: boolean }[]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button key={o.id} aria-pressed={value === o.id} disabled={o.disabled} onClick={() => onChange(o.id)}>{o.name}{o.count !== undefined && <b>{int(o.count)}</b>}</button>)}</div>;
}
export const Note = ({ children, icon = "info" }: { children: ReactNode; icon?: "info" | "shield" | "lock" }) => <div className="note"><Icon name={icon} /><div>{children}</div></div>;
