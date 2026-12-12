import { useEffect, useMemo, useRef, useState } from "react";
import { clockOptions, rangeLabel, resolveRange, useApp, type Preset } from "../store.ts";
import { addDays, dateInfo, daysBetween, firstDate, lastDate } from "../sim/time.ts";
import type { Day } from "../data/types.ts";
import { Icon } from "./icons.tsx";

export function FilterBar() {
  const { id, m, clock, range, saved, update } = useApp();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const choice = saved.range[id];
  const [from, setFrom] = useState(range.from), [to, setTo] = useState(range.to);
  const f = m.f, options = clockOptions(id), key = `${clock.date}@${clock.min}`, Word = f.word === "season" ? "Season" : "Festival";
  const presets: { id: Preset; name: string }[] = [
    { id: "today", name: "Today" }, { id: "yesterday", name: "Yesterday" }, ...(m.long ? [{ id: "last7" as const, name: "Last 7 days" }] : []),
    { id: "festival", name: `${Word} so far` }, { id: "whole", name: `Whole ${f.word}` }, ...(m.long ? [] : [{ id: "last30" as const, name: "Last 30 days" }]), { id: "all", name: "Since sales opened" },
  ];
  // the Arena festivals, each as one range of days
  const runs = useMemo(() => {
    const out: { name: string; from: string; to: string }[] = [];
    f.days.forEach((d, i) => { if (d.event) { if (f.days[i - 1]?.event === d.event) out[out.length - 1].to = d.date; else out.push({ name: d.event, from: d.date, to: d.date }); } });
    return out;
  }, [f]);

  useEffect(() => {
    if (!open) return;
    setFrom(range.from); setTo(range.to);
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    addEventListener("pointerdown", out); addEventListener("keydown", esc);
    box.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    return () => { removeEventListener("pointerdown", out); removeEventListener("keydown", esc); };
  }, [open]); // eslint-disable-line
  const save = (c: typeof choice) => update((s) => ({ ...s, range: { ...s.range, [id]: c } }));
  const choose = (c: typeof choice) => { save(c); setOpen(false); trigger.current?.focus(); };
  const day = (d: string) => choose({ preset: "custom", from: d, to: d });
  const n = daysBetween(range.from, range.to) + 1, back = addDays(range.from, -n), ahead = addDays(range.to, n);
  const groups = [...new Set(options.map((o) => o.group))];
  const one = range.from === range.to;
  const name = presets.find((p) => p.id === choice.preset)?.name ?? (one ? "Day" : runs.find((r) => r.from === range.from && r.to === range.to)?.name ?? "Dates");

  return (
    <div className="filters" role="group" aria-label="Filters">
      <div className="pop-box" ref={box}>
        <div className="stepper">
          <button className="btn icon-only" aria-label={one ? "Previous day" : `Previous ${n} days`} disabled={back < firstDate(f)} onClick={() => save({ preset: "custom", from: back, to: addDays(range.to, -n) })}><Icon name="left" /></button>
          <button ref={trigger} className="btn field" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="calendar" /><span>{name}</span><em>{rangeLabel(range, id)}</em><Icon name="caret" /></button>
          <button className="btn icon-only" aria-label={one ? "Next day" : `Next ${n} days`} disabled={ahead > lastDate(f)} onClick={() => save({ preset: "custom", from: addDays(range.from, n), to: ahead })}><Icon name="right" /></button>
        </div>
        {open && (
          <div className={`pop ${m.long ? "wide" : ""}`} role="dialog" aria-label="Choose dates">
            <div className="pop-cols">
              <div role="radiogroup" aria-label="Quick ranges">
                {presets.map((p) => <button key={p.id} role="radio" aria-checked={choice.preset === p.id} onClick={() => choose({ preset: p.id })}><span>{p.name}</span><em>{rangeLabel(resolveRange({ preset: p.id }, id, clock), id)}</em>{choice.preset === p.id && <Icon name="check" />}</button>)}
              </div>
              {m.long
                ? <Calendar days={f.days} today={clock.date} from={range.from} to={range.to} onPick={day} />
                : <div role="radiogroup" aria-label="Festival days">
                    {f.days.map((d) => { const on = choice.preset === "custom" && one && range.from === d.date; return <button key={d.id} role="radio" aria-checked={on} onClick={() => day(d.date)}><span>{dateInfo(d.date, f).short}</span><em>{d.date > clock.date ? "still to come" : d.date === clock.date ? "today" : ""}</em>{on && <Icon name="check" />}</button>; })}
                  </div>}
              {m.long && <div role="radiogroup" aria-label="Arena nights" className="runs">
                <h3>Arena nights</h3>
                {runs.map((r) => { const on = choice.preset === "custom" && range.from === r.from && range.to === r.to; return <button key={r.from} role="radio" aria-checked={on} onClick={() => choose({ preset: "custom", from: r.from, to: r.to })}><span>{r.name}</span><em>{dateInfo(r.from, f).tick}{r.to > r.from ? ` to ${dateInfo(r.to, f).tick}` : ""}</em>{on && <Icon name="check" />}</button>; })}
              </div>}
            </div>
            <form className="pop-custom" onSubmit={(e) => { e.preventDefault(); if (from && to && from <= to) choose({ preset: "custom", from, to }); }}>
              <label>From<input type="date" value={from} min={firstDate(f)} max={lastDate(f)} onChange={(e) => setFrom(e.target.value)} required /></label>
              <label>To<input type="date" value={to} min={from || firstDate(f)} max={lastDate(f)} onChange={(e) => setTo(e.target.value)} required /></label>
              <button className="btn primary sm" disabled={!from || !to || from > to}>Show dates</button>
            </form>
          </div>
        )}
      </div>
      <label className="field select"><Icon name="clock" /><span>Dashboard clock</span>
        <select value={options.some((o) => o.key === key) ? key : ""} onChange={(e) => { const o = options.find((x) => x.key === e.target.value); if (o) update((s) => ({ ...s, clock: { ...s.clock, [id]: o.clock } })); }}>
          {groups.map((g) => <optgroup key={g} label={g}>{options.filter((o) => o.group === g).map((o) => <option key={o.key + g} value={o.key}>{o.label}</option>)}</optgroup>)}
        </select>
      </label>
      <p className="filters-note">{m.long ? `Day ${daysBetween(f.days[0].date, clock.date) + 1} of ${f.days.length}. ` : ""}Days run 06:00 to 06:00.</p>
    </div>
  );
}

/** Ten weeks at a glance. Arrow keys move by day and by week; a dot marks an Arena festival. */
function Calendar({ days, today, from, to, onPick }: { days: Day[]; today: string; from: string; to: string; onPick: (d: string) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const start = days.find((d) => d.date === from) ?? days.find((d) => d.date === today) ?? days[0];
  const [at, setAt] = useState(start.date);
  const lead = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(days[0].dow);
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(at, step);
    if (!days.some((d) => d.date === next)) return;
    setAt(next);
    grid.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
  };
  return (
    <div className="cal">
      <div className="cal-head" aria-hidden="true">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="cal-grid" ref={grid} role="group" aria-label="Days of the season" onKeyDown={key}>
        {Array.from({ length: lead }, (_, i) => <span key={i} />)}
        {days.map((d, i) => (
          <button key={d.id} data-date={d.date} tabIndex={d.date === at ? 0 : -1} aria-pressed={d.date >= from && d.date <= to} aria-label={`${d.long}${d.event ? `, ${d.event}` : ""}${d.date === today ? ", today" : ""}`} title={d.event || undefined}
            className={`${d.date === today ? "today" : ""} ${d.date > today ? "future" : ""} ${d.event ? "event" : ""}`} onClick={() => onPick(d.date)}>
            {(i === 0 || d.num === "1") && <em>{d.long.split(" ")[2].slice(0, 3)}</em>}{d.num}
          </button>
        ))}
      </div>
    </div>
  );
}
