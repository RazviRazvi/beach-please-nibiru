/* Time in the dashboard. A festival day runs from 06:00 to 06:00 the next morning, so a set at 01:00 belongs to the night
   it is part of, as in the app. Minutes are counted from midnight of the day: 01:00 after midnight is 1500. */
import type { Day, FestivalData } from "../data/types.ts";

export const DAY_START = 360;
export const SLOT = 30;
export const SLOTS = 48;
export const DAY_END = DAY_START + SLOT * SLOTS;
export const PRESALE_DAYS = 42;

export interface DateInfo { date: string; day: Day | null; index: number; short: string; long: string; tick: string }
export interface Clock { date: string; min: number }
export interface Range { from: string; to: string }

const MS = 86_400_000;
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * MS).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);

export function dateInfo(iso: string, f: FestivalData): DateInfo {
  const d = new Date(utc(iso));
  const day = f.days.find((x) => x.date === iso) ?? null;
  const dow = d.getUTCDay(), n = d.getUTCDate(), m = MON[d.getUTCMonth()];
  return { date: iso, day, index: daysBetween(f.days[0].date, iso), short: `${DOW[dow]} ${n} ${m}`, long: day?.long ?? `${DOW_LONG[dow]} ${n} ${m}`, tick: day && f.days.length < 15 ? day.tag : `${n} ${m}` };
}
export const firstDate = (f: FestivalData) => addDays(f.days[0].date, -PRESALE_DAYS);
export const lastDate = (f: FestivalData) => f.days[f.days.length - 1].date;
export function dates(r: Range): string[] {
  const out: string[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push(d);
  return out;
}
/** too many days for a small chart to show one bar each */
export const isLong = (r: Range) => daysBetween(r.from, r.to) > 34;
export const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.round(min) % 60).padStart(2, "0")}`;

/** How much of a slot has happened by the clock: 0, 1 or a part. */
export function done(date: string, slot: number, clock: Clock): number {
  if (date !== clock.date) return date < clock.date ? 1 : 0;
  const a = DAY_START + slot * SLOT;
  return Math.max(0, Math.min(1, (clock.min - a) / SLOT));
}

export interface Bucket { key: string; tick: string; label: string; date: string; /** more than one when a bar is a week */ dates: string[]; a: number; b: number; future: boolean }
/** One day reads hour by hour; more than one day reads day by day, or week by week where `weekly` asks for it and the range is long. */
export function buckets(r: Range, f: FestivalData, clock: Clock, weekly = false): Bucket[] {
  if (r.from === r.to) {
    return Array.from({ length: 24 }, (_, h) => {
      const from = DAY_START + h * 60;
      return { key: `${r.from}-${h}`, tick: hhmm(from), label: `${hhmm(from)} to ${hhmm(from + 60)}`, date: r.from, dates: [r.from], a: h * 2, b: h * 2 + 2, future: done(r.from, h * 2, clock) === 0 };
    });
  }
  const all = dates(r);
  if (weekly && isLong(r)) {
    return Array.from({ length: Math.ceil(all.length / 7) }, (_, w) => {
      const week = all.slice(w * 7, w * 7 + 7), from = dateInfo(week[0], f), to = dateInfo(week[week.length - 1], f);
      return { key: week[0], tick: from.tick.replace(/^[A-Z][a-z]{2} (?=\d)/, ""), label: `${from.short} to ${to.short}`, date: week[0], dates: week, a: 0, b: SLOTS, future: week[0] > clock.date };
    });
  }
  return all.map((d) => {
    const i = dateInfo(d, f);
    return { key: d, tick: i.tick, label: i.long, date: d, dates: [d], a: 0, b: SLOTS, future: d > clock.date };
  });
}
