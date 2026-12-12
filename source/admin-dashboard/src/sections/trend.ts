import { useApp } from "../store.ts";
import { addDays, daysBetween, firstDate, hhmm, type Bucket, type Clock, type Range } from "../sim/time.ts";
import type { Delta } from "../ui/kit.tsx";

/** Change against the period of the same length just before, cut at the same time of day. */
export function useTrend(b: Bucket[]) {
  const { m, clock, range } = useApp();
  const f = m.f, n = daysBetween(range.from, range.to) + 1;
  const trend = (get: (r: Range, c: Clock) => number, festivalOnly: boolean, upIsGood: boolean | undefined = true): Delta => {
    const prev = { from: addDays(range.from, -n), to: addDays(range.to, -n) }, at = { date: addDays(clock.date, -n), min: clock.min };
    const start = festivalOnly ? f.days[0].date : firstDate(f);
    if (range.from > clock.date) return { change: null, text: "Still to come" };
    if (prev.from < start) return { change: null, text: n === 1 ? "First day, nothing to compare" : "No earlier period to compare" };
    const partial = range.to >= clock.date, p = get(prev, partial ? at : clock), c = get(range, clock);
    if (!p) return { change: null, text: "No earlier period to compare" };
    return { change: c / p - 1, upIsGood, text: n === 1 ? (partial ? `than the day before by ${hhmm(clock.min)}` : "than the day before") : `than the ${n} days before` };
  };
  /** up to twelve points ending at the clock */
  const spark = (get: (x: Bucket) => number) => {
    const seen = b.filter((x) => !x.future);
    return seen.length < 2 ? undefined : seen.slice(-12).map(get);
  };
  return { trend, spark };
}
