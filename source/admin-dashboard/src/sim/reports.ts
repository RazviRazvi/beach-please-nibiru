/* Made-up reports for the Safety queue. Adults appear under an invented handle; Under 18 cases carry no handle at all. */
import type { Model } from "./model.ts";
import { between, hash, pick, rnd } from "./rng.ts";
import { DAY_START, daysBetween, hhmm, type Clock, type Range } from "./time.ts";

export type Status = "open" | "review" | "resolved";
export interface Report {
  id: string; u18: boolean; date: string; min: number; surface: string; reason: string; priority: "high" | "normal";
  handle: string | null; times: number; status: Status; outcome: string | null; owner: string | null;
}
const WORD_A = ["neon", "sunrise", "bass", "sandy", "glitter", "midnight", "echo", "salty", "velvet", "pixel", "thunder", "mellow"];
const WORD_B = ["fox", "wave", "otter", "comet", "gull", "tiger", "cactus", "robot", "dolphin", "raven", "mango", "lynx"];
export const handle = (key: string) => `${pick(`${key}a`, WORD_A)}_${pick(`${key}b`, WORD_B)}${10 + (hash(key) % 89)}`;

const ADULT: [string, string[]][] = [
  ["Discover profile", ["Fake profile", "Unwanted messages", "Offensive content", "Looks under 18"]],
  ["Chat message", ["Unwanted messages", "Threat", "Selling or spam", "Offensive content"]],
  ["Group", ["Offensive name", "Selling or spam"]],
  ["Story", ["Filmed without consent", "Offensive content"]],
  ["Fan clip", ["Filmed without consent", "Offensive content"]],
];
const MINOR: [string, string[]][] = [
  ["Friend request", ["Request from someone they did not meet", "Repeated requests"]],
  ["Group chat", ["Bullying", "Offensive content"]],
  ["Story", ["Filmed without consent"]],
];
const HIGH = new Set(["Threat", "Looks under 18", "Filmed without consent", "Request from someone they did not meet", "Bullying"]);
export const OUTCOMES = ["Warning sent", "Content removed", "Account paused", "No action needed"];
export const OUTCOMES_U18 = ["Content removed", "Other account paused", "Handed to the child-safety lead", "No action needed"];

const cache = new Map<string, Omit<Report, "status" | "outcome" | "owner">[]>();
function all(m: Model) {
  const hit = cache.get(m.id);
  if (hit) return hit;
  const out: Omit<Report, "status" | "outcome" | "owner">[] = [];
  let n = 400, k = 20;
  m.f.days.forEach((d) => {
    const size = Math.round((m.long ? 5 + m.people(d.date) / 2200 : 26) * between(`reps|${m.id}|${d.id}`, 0.8, 1.2));
    const items = Array.from({ length: size }, (_, i) => {
      const key = `rep|${m.id}|${d.id}|${i}`;
      const u18 = rnd(`${key}u`) < 0.24;
      const [surface, reasons] = pick(`${key}s`, u18 ? MINOR : ADULT);
      const reason = pick(`${key}r`, reasons);
      const min = Math.min(1790, Math.round(DAY_START + 480 + 900 * Math.pow(rnd(`${key}t`), 0.75)));
      return { u18, date: d.date, min, surface, reason, priority: HIGH.has(reason) ? ("high" as const) : ("normal" as const), handle: u18 ? null : handle(key), times: 1 + Math.floor(3.4 * Math.pow(rnd(`${key}n`), 2.4)) };
    }).sort((a, b) => a.min - b.min);
    for (const it of items) out.push({ ...it, id: it.u18 ? `U18-${String(++k).padStart(3, "0")}` : `R-${++n}` });
  });
  cache.set(m.id, out);
  return out;
}

export type Triage = Record<string, { status: Status; outcome: string | null; owner: string | null }>;

/** Reports made by the clock; older ones have usually been dealt with. What you did in this browser wins. */
export function reports(m: Model, r: Range, clock: Clock, triage: Triage): Report[] {
  return all(m)
    .filter((x) => x.date >= r.from && x.date <= r.to && (x.date < clock.date || (x.date === clock.date && x.min <= clock.min)))
    .map((x): Report => {
      const mine = triage[`${m.id}:${x.id}`];
      if (mine) return { ...x, ...mine };
      const age = daysBetween(x.date, clock.date) * 1440 + clock.min - x.min, luck = rnd(`st|${m.id}|${x.id}`);
      const status: Status = age > 900 ? (luck < 0.95 ? "resolved" : "review") : age > 150 ? (luck < 0.55 ? "resolved" : luck < 0.8 || x.priority === "high" ? "review" : "open") : luck < 0.2 ? "review" : "open";
      return { ...x, status, owner: status === "open" ? null : pick(`ow|${x.id}`, ["mod.tide", "mod.ember", "mod.dune"]), outcome: status === "resolved" ? pick(`oc|${x.id}`, x.u18 ? OUTCOMES_U18 : OUTCOMES) : null };
    })
    .sort((a, b) => (a.date === b.date ? b.min - a.min : a.date < b.date ? 1 : -1));
}
export const reportTime = (x: { min: number }) => hhmm(x.min);
