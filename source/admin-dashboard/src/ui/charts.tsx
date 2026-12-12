import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ticks } from "./format.ts";
import { showTip, tipProps, type TipRow } from "./tip.tsx";

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(Math.floor(ref.current.clientWidth)); // measured before the first paint, so a chart never shows up late
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export interface Series { id: string; name: string; color: string; values: (number | null)[]; muted?: boolean }
export function Legend({ items, line }: { items: { name: string; color: string }[]; line?: boolean }) {
  return <ul className="legend">{items.map((s) => <li key={s.name}><i className={line ? "line" : ""} style={{ background: s.color }} />{s.name}</li>)}</ul>;
}

const topRound = (x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
};

/** Values over time: a line or area with a crosshair, or stacked columns. One axis, always from zero. */
export function TimeChart({ ticksX, labels, series, kind, format, axis = format, height = 220, max, summary, now }: {
  ticksX: string[]; labels: string[]; series: Series[]; kind: "area" | "columns"; format: (n: number) => string; axis?: (n: number) => string;
  height?: number; max?: number; summary: string; now?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const clip = useId();
  const n = ticksX.length, columns = kind === "columns";
  const totals = labels.map((_, i) => series.reduce((s, x) => s + (x.values[i] ?? 0), 0));
  const peak = max ?? (columns ? Math.max(0, ...totals) : Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0))));
  const yt = ticks(peak, height < 150 ? 2 : 4), top = yt[yt.length - 1];
  const left = Math.max(...yt.map((v) => axis(v).length)) * 6.6 + 12, right = 10, t = 8, b = 24;
  const w = Math.max(10, width - left - right), h = height - t - b;
  const band = w / (columns ? n : Math.max(1, n - 1));
  const x = (i: number) => left + (columns ? band * (i + 0.5) : band * i), y = (v: number) => t + h - (v / top) * h;
  const every = Math.max(1, Math.ceil((Math.max(...ticksX.map((s) => s.length)) * 6.4 + 14) / band));
  const last = series[0].values.findLastIndex((v) => v !== null);

  const point = (i: number | null, cx?: number, cy?: number) => {
    setAt(i);
    if (i === null || !ref.current) return showTip(null);
    const box = ref.current.getBoundingClientRect();
    const rows: TipRow[] = series.filter((s) => s.values[i] !== null).map((s) => ({ label: s.name, value: format(s.values[i]!), color: s.color }));
    if (columns && rows.length > 1) rows.push({ label: "Total", value: format(totals[i]) });
    showTip({ x: cx ?? box.left + x(i), y: cy ?? box.top + t + 10, title: labels[i], rows: rows.length ? rows : [{ label: "Not yet", value: "–" }] });
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === "Escape") return point(null);
    if (e.key === "Home" || e.key === "End") { e.preventDefault(); return point(e.key === "Home" ? 0 : n - 1); }
    if (!step) return;
    e.preventDefault();
    point(Math.max(0, Math.min(n - 1, (at ?? (last >= 0 ? last : 0)) + step)));
  };
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} tabIndex={0} role="img" aria-label={`${summary} Use the left and right arrow keys to read values.`}
          onKeyDown={key} onBlur={() => point(null)} onPointerLeave={() => point(null)}
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left - left;
            point(Math.max(0, Math.min(n - 1, columns ? Math.floor(px / band) : Math.round(px / band))), e.clientX, e.clientY);
          }}>
          {yt.map((v) => <g key={v}><line x1={left} x2={left + w} y1={y(v)} y2={y(v)} className={v ? "grid" : "base"} /><text x={left - 8} y={y(v) + 4} className="tick end">{axis(v)}</text></g>)}
          {ticksX.map((s, i) => (i % every === 0 && (x(i) + s.length * 3.2 < width)) && <text key={i} x={x(i)} y={height - 6} className="tick mid">{s}</text>)}
          {at !== null && (columns
            ? <rect x={x(at) - band / 2} y={t} width={band} height={h} className="hover-band" />
            : <line x1={x(at)} x2={x(at)} y1={t} y2={t + h} className="cross" />)}
          {now !== undefined && now > 0 && now < n - 1 && !columns && <g><line x1={left + band * now} x2={left + band * now} y1={t} y2={t + h} className="now" /><text x={left + band * now + 5} y={t + 10} className="tick strong">Now</text></g>}
          {columns
            ? labels.map((_, i) => {
                const bw = Math.min(24, band * 0.66);
                let acc = 0;
                const parts = series.filter((s) => (s.values[i] ?? 0) > 0);
                return <g key={i}>{parts.map((s, k) => {
                  const v = s.values[i]!, y0 = y(acc), y1 = y(acc + v), gap = k ? 2 : 0;
                  acc += v;
                  const hh = y0 - y1 - gap;
                  return hh <= 0.4 ? null : k === parts.length - 1 ? <path key={s.id} d={topRound(x(i) - bw / 2, y1, bw, hh, 4)} fill={s.color} /> : <rect key={s.id} x={x(i) - bw / 2} y={y1} width={bw} height={hh} fill={s.color} />;
                })}</g>;
              })
            : series.map((s) => {
                const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)] as const)).filter((p) => p !== null);
                if (!pts.length) return null;
                const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
                const end = pts[pts.length - 1];
                return <g key={s.id} clipPath={`url(#${clip})`}>
                  {!s.muted && <path d={`${d}L${end[0]},${y(0)}L${pts[0][0]},${y(0)}Z`} fill={s.color} opacity={0.12} />}
                  <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  {!s.muted && (pts.length < n || n < 8) && <circle cx={end[0]} cy={end[1]} r={4.5} fill={s.color} className="ring" />}
                </g>;
              })}
          <clipPath id={clip}><rect x={left - 6} y={0} width={w + 12} height={height} /></clipPath>
          {!columns && at !== null && series.map((s) => s.values[at] !== null && <circle key={s.id} cx={x(at)} cy={y(s.values[at]!)} r={4.5} fill={s.color} className="ring" />)}
        </svg>
      )}
    </div>
  );
}

export interface BarItem { id: string; name: string; value: number; tag?: string; tip?: TipRow[] }
/** Ranked bars on one baseline, one colour: the length carries the value. */
export function Bars({ items, format, color = "var(--s1)", keepOrder, limit, label, wrap }: { items: BarItem[]; format: (n: number) => string; color?: string; keepOrder?: boolean; limit?: number; label: string; wrap?: boolean }) {
  const sorted = (keepOrder ? items : [...items].sort((a, b) => b.value - a.value)).slice(0, limit ?? items.length);
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={`bars${wrap ? " wrap" : ""}`} aria-label={label}>
      {sorted.map((i) => (
        <li key={i.id} tabIndex={0} {...tipProps(i.name, i.tip ?? [{ label, value: format(i.value), color }])}>
          <span className="bars-name"><span>{i.name}</span>{i.tag && <em>{i.tag}</em>}</span>
          <span className="bars-track"><i style={{ width: `${(i.value / max) * 100}%`, background: color }} /></span>
          <span className="bars-val">{format(i.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A few ordered steps as columns, with the value on each cap (used where there are under ten). */
export function Steps({ items, format, label, color = "var(--s1)", height = 190 }: { items: { id: string; tick: string; title: string; value: number; muted?: boolean }[]; format: (n: number) => string; label: string; color?: string; height?: number }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="steps" style={{ height }} aria-label={label}>
      {items.map((i) => (
        <li key={i.id} tabIndex={0} {...tipProps(i.title, [{ label, value: format(i.value), color: i.muted ? "var(--muted-mark)" : color }])}>
          <span className="steps-bar"><b>{format(i.value)}</b><i style={{ height: `calc((100% - 20px) * ${(i.value / max).toFixed(4)})`, background: i.muted ? "var(--muted-mark)" : color }} /></span>
          <span className="steps-tick">{i.tick}</span>
        </li>
      ))}
    </ul>
  );
}

/** One whole split into a few parts. Tall: shares printed where they fit. Thin: no text, the figures sit beside it. */
export function Split({ parts, tall, format, label }: { parts: { id: string; name: string; value: number; color: string }[]; tall?: boolean; format: (n: number) => string; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const shown = parts.filter((p) => p.value > 0), sum = shown.reduce((n, p) => n + p.value, 0) || 1;
  return (
    <div ref={ref} className={`split ${tall ? "tall" : "thin"}`} role="img" tabIndex={tall ? 0 : undefined}
      aria-label={`${label}: ${shown.map((p) => `${p.name} ${format(p.value)}, ${Math.round((p.value / sum) * 100)}%`).join("; ")}`}>
      {shown.map((p) => {
        const share = p.value / sum, text = `${Math.round(share * 100)}%`;
        return <span key={p.id} style={{ flexGrow: p.value, background: p.color }} {...tipProps(p.name, [{ label: `${text} of the total`, value: format(p.value), color: p.color }])}>{tall && share * width > 46 ? text : ""}</span>;
      })}
    </div>
  );
}

export function Meter({ name, share, figure, tip }: { name: string; share: number; figure: string; tip: TipRow[] }) {
  return (
    <li tabIndex={0} {...tipProps(name, tip)}>
      <span className="meter-name">{name}</span><span className="meter-fig">{figure}</span>
      <span className="meter-track"><i style={{ width: `${Math.min(100, share * 100)}%` }} /></span>
    </li>
  );
}

export function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values), w = 88, h = 26;
  if (values.length < 2) return null;
  const p = values.map((v, i) => [2 + i * ((w - 8) / (values.length - 1)), h - 3 - (v / max) * (h - 8)] as const);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <polyline points={p.map((q) => q.map((n) => n.toFixed(1)).join(",")).join(" ")} />
      <circle cx={p[p.length - 1][0]} cy={p[p.length - 1][1]} r={3.5} />
    </svg>
  );
}

/** Rows by hour, one hue, darker or brighter = more. Arrow keys move between cells. */
export function Heatmap({ cols, heads, rows, format, unit, caption }: { cols: string[]; /** what to print above each column, when that is less than its full name */ heads?: string[]; rows: { id: string; name: string; group: string; first: boolean; values: number[]; notes: string[] }[]; format: (n: number) => string; unit: string; caption: string }) {
  const [at, setAt] = useState<[number, number]>([0, 0]);
  const ref = useRef<HTMLTableElement>(null);
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const step = (v: number) => (v <= 0 ? 0 : Math.min(7, 1 + Math.floor((v / max) * 6.999)));
  const move = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const next: [number, number] = [Math.max(0, Math.min(rows.length - 1, at[0] + d[0])), Math.max(0, Math.min(cols.length - 1, at[1] + d[1]))];
    setAt(next);
    ref.current?.querySelector<HTMLElement>(`[data-cell="${next.join("-")}"]`)?.focus();
  };
  return (
    <div className="heat-wrap">
      <table className={`heat${cols.length > 30 ? " fine-cells" : ""}`} ref={ref} onKeyDown={move}>
        <caption className="sr">{caption}</caption>
        <thead><tr><th scope="col"><span className="sr">Day and stage</span></th>{cols.map((c, i) => <th key={c} scope="col">{heads ? <><span className="sr">{c}</span><span aria-hidden="true" className="over">{heads[i]}</span></> : c.slice(0, 2)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} className={r.first && i ? "gap" : ""}>
              <th scope="row">{r.group && <b>{r.first ? r.group : ""}</b>}<span>{r.name}</span></th>
              {r.values.map((v, j) => (
                <td key={j} data-cell={`${i}-${j}`} tabIndex={at[0] === i && at[1] === j ? 0 : -1} className={`q${step(v)}`} onClick={() => setAt([i, j])}
                  {...tipProps(`${r.group ? `${r.group} · ` : ""}${r.name}, ${cols[j]}`, [{ label: r.notes[j] || "Nothing on", value: v ? format(v) : "–" }])}>
                  <span className="sr">{v ? `${format(v)} ${unit}` : "nothing on"}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="heat-scale"><span>Fewer</span>{[1, 2, 3, 4, 5, 6, 7].map((q) => <i key={q} className={`q${q}`} />)}<span>{format(max)} {unit}</span></div>
    </div>
  );
}
