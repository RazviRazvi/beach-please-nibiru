import { useState } from "react";
import type { AppSet, Day } from "../data/types.ts";
import { useApp } from "../store.ts";
import { addDays, hhmm } from "../sim/time.ts";
import { useWidth, Legend } from "./charts.tsx";
import { compact, int, ticks } from "./format.ts";
import { Panel, type TableDef } from "./kit.tsx";
import { showTip, tipProps } from "./tip.tsx";

const A = 840, B = 1800, STEP = 15;
/** The whole night on one time axis: how many people are active, and underneath, what was on each stage at that moment. */
export function NightStrip({ day }: { day: Day }) {
  const { m, clock } = useApp();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const times = Array.from({ length: (B - A) / STEP + 1 }, (_, i) => A + i * STEP);
  const yesterday = m.f.days.find((d) => d.date === addDays(day.date, -1)) ?? null;
  const end = day.date < clock.date ? B : day.date === clock.date ? clock.min : -1;
  const tonight = times.filter((t) => t <= end).map((t) => [t, m.active(day.date, t)] as const);
  if (end > A && end < B && end % STEP) tonight.push([end, m.active(day.date, end)]);
  const before = yesterday ? times.map((t) => [t, m.active(yesterday.date, t)] as const) : [];
  const yt = ticks(Math.max(1, ...tonight.map((p) => p[1]), ...before.map((p) => p[1])), 3), top = yt[yt.length - 1];
  const left = 104, right = 12, h = 168, t0 = 10, lane = 30;
  const w = Math.max(10, width - left - right), total = t0 + h + 26 + m.f.stages.length * lane + 4;
  const x = (t: number) => left + ((t - A) / (B - A)) * w, y = (v: number) => t0 + h - (v / top) * h;
  const path = (p: (readonly [number, number])[]) => p.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const sets = m.setsOn(day.date);
  const peak = tonight.reduce((a, p) => (p[1] > a[1] ? p : a), [A, 0] as readonly [number, number]);

  const read = (i: number | null, cx?: number, cy?: number) => {
    setAt(i);
    if (i === null || !ref.current) return showTip(null);
    const t = times[i], box = ref.current.getBoundingClientRect();
    const on = m.f.stages.map((s) => sets.find((k) => k.stage === s.id && k.from <= t && k.to > t)).filter((s): s is AppSet => !!s);
    showTip({ x: cx ?? box.left + x(t), y: cy ?? box.top + 20, title: hhmm(t), rows: [
      { label: `active, ${day.tag}`, value: t <= end ? int(m.active(day.date, t)) : "–", color: "var(--s1)" },
      ...(yesterday ? [{ label: `active, ${yesterday.tag}`, value: int(m.active(yesterday.date, t)), color: "var(--muted-mark)" }] : []),
      ...on.map((s) => ({ label: m.stage(s.stage), value: s.artist })),
    ] });
  };
  const rows = times.map((t) => ({ t, a: t <= end ? m.active(day.date, t) : 0, b: yesterday ? m.active(yesterday.date, t) : 0, on: sets.filter((s) => s.from <= t && s.to > t).map((s) => `${s.artist} (${m.stage(s.stage)})`).join(", ") }));
  const def: TableDef<(typeof rows)[number]> = { name: "Activity across the night", rows: rows.filter((r) => r.t % 30 === 0), id: (r) => String(r.t), cols: [
    { key: "t", head: "Time", value: (r) => hhmm(r.t), sort: (r) => r.t }, { key: "a", head: `${day.tag}`, num: true, value: (r) => r.a, cell: (r) => (r.t <= end ? int(r.a) : "–") },
    ...(yesterday ? [{ key: "b", head: `${yesterday.tag}`, num: true, value: (r: (typeof rows)[number]) => r.b }] : []), { key: "on", head: "On stage", value: (r) => r.on }] };
  const legend = [{ name: `${day.tag}`, color: "var(--s1)" }, ...(yesterday ? [{ name: `${yesterday.tag}, the night before`, color: "var(--muted-mark)" }] : [])];

  return (
    <Panel title="Activity across the night" table={def} className="strip" note={end < 0 ? "Still to come: the stages show what is planned." : peak[1] ? `People with the app open. Peak ${int(peak[1])} at ${hhmm(peak[0])}.` : "People with the app open."} actions={<Legend line items={legend} />}>
      <div ref={ref} className="chart" style={{ height: total }}>
        {width > 0 && (
          <svg width={width} height={total}>
            <g>
              {yt.map((v) => <g key={v}><line x1={left} x2={left + w} y1={y(v)} y2={y(v)} className={v ? "grid" : "base"} /><text x={left - 10} y={y(v) + 4} className="tick end">{compact(v)}</text></g>)}
              {times.filter((t) => t % (w < 620 ? 120 : 60) === 0).map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={t0 + h} y2={total - 4} className="grid" /><text x={x(t)} y={t0 + h + 17} className="tick mid">{hhmm(t)}</text></g>)}
              {before.length > 0 && <path d={path(before)} fill="none" stroke="var(--muted-mark)" strokeWidth={2} strokeLinejoin="round" />}
              {tonight.length > 1 && <>
                <path d={`${path(tonight)}L${x(tonight[tonight.length - 1][0])},${y(0)}L${x(A)},${y(0)}Z`} fill="var(--s1)" opacity={0.13} />
                <path d={path(tonight)} fill="none" stroke="var(--s1)" strokeWidth={2} strokeLinejoin="round" />
              </>}
              {at !== null && <line x1={x(times[at])} x2={x(times[at])} y1={t0} y2={total - 4} className="cross" />}
              {end > A && end < B && <g>
                <line x1={x(end)} x2={x(end)} y1={t0} y2={total - 4} className="now" />
                <circle cx={x(end)} cy={y(tonight[tonight.length - 1][1])} r={5} fill="var(--s1)" className="ring" />
                <text x={x(end) + 8} y={t0 + 10} className="tick strong halo">Now, {compact(tonight[tonight.length - 1][1])}</text>
              </g>}
            </g>
            <rect x={left} y={t0} width={w} height={h} fill="transparent" tabIndex={0} role="img" aria-label={`People active on ${day.long}${peak[1] ? `, peak ${int(peak[1])} at ${hhmm(peak[0])}` : ""}. Use the left and right arrow keys to read values.`}
              onPointerMove={(e) => { const r = ref.current!.getBoundingClientRect(); read(Math.max(0, Math.min(times.length - 1, Math.round(((e.clientX - r.left - left) / w) * (times.length - 1)))), e.clientX, e.clientY); }}
              onPointerLeave={() => read(null)} onBlur={() => read(null)}
              onKeyDown={(e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s) return; e.preventDefault(); read(Math.max(0, Math.min(times.length - 1, (at ?? Math.round((Math.max(A, Math.min(end, B)) - A) / STEP)) + s))); }} />
            {m.f.stages.map((st, i) => {
              const top0 = t0 + h + 26 + i * lane, list = sets.filter((s) => s.stage === st.id).sort((a, b) => a.from - b.from);
              return <g key={st.id}>
                <text x={0} y={top0 + lane / 2 + 3} className="tick strong">{st.name}</text>
                {!list.length && <text x={left + 4} y={top0 + lane / 2 + 3} className="tick">{m.long ? "No concert listed" : "Closed"}</text>}
                {list.map((s, k) => {
                  const nextFrom = list[k + 1]?.from ?? B, to = Math.min(s.to, nextFrom, B), px = x(Math.max(A, s.from)), pw = Math.max(2, x(to) - px - 2);
                  const on = day.date === clock.date && s.from <= clock.min && s.to > clock.min;
                  const name = s.artist.length * 6 + 11 < pw ? s.artist : "";
                  return <g key={s.id} className={`setblock${s.headliner ? " head" : ""}${on ? " on" : ""}`} {...tipProps(s.artist, [{ label: "going", value: int(m.going(s, clock)) }, { label: m.stage(s.stage), value: `${s.approx ? "~" : ""}${s.time} to ${s.end}` }])}>
                    <rect x={px} y={top0 + 3} width={pw} height={lane - 6} rx={4} />{name && <text x={px + 7} y={top0 + lane / 2 + 4}>{name}</text>}
                  </g>;
                })}
              </g>;
            })}
          </svg>
        )}
      </div>
    </Panel>
  );
}
