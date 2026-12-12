import type { AppSet } from "../data/types.ts";
import type { Model } from "./model.ts";
import { between } from "./rng.ts";
import type { Clock, Range } from "./time.ts";

export interface Clash { id: string; a: AppSet; b: AppSet; overlap: number; goingA: number; goingB: number; both: number; from: number; to: number }

/** Sets on different stages that run at the same time, biggest shared audience first. */
export function clashes(m: Model, r: Range, clock: Clock, min = 15): Clash[] {
  const sets = m.setsIn(r), out: Clash[] = [];
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      let [a, b] = [sets[i], sets[j]];
      if (a.day !== b.day || a.stage === b.stage || a.artist === b.artist) continue;
      const from = Math.max(a.from, b.from), to = Math.min(a.to, b.to);
      if (to - from < min) continue;
      let goingA = m.going(a, clock), goingB = m.going(b, clock);
      if (goingB > goingA) [a, b, goingA, goingB] = [b, a, goingB, goingA];
      out.push({ id: `${a.id}|${b.id}`, a, b, overlap: to - from, goingA, goingB, from, to, both: Math.round(goingB * between(`clash|${a.id}|${b.id}`, 0.28, 0.55)) });
    }
  }
  return out.sort((x, y) => y.both - x.both);
}
