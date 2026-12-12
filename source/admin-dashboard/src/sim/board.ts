/* The Games leaderboard, as the app computes it (mockup block "leaderboard"): points are the XP of a player's best round of each game
   per day, the players are the app's own made-up nicknames, and the formula and seed are the same, so both show the same ranking.
   The app's demo user is left out. Flags and collected prizes exist only here and are simulated. */
import { app } from "../data/app.ts";
import type { Model } from "./model.ts";
import { hash as seeded, pick, rnd } from "./rng.ts";
import type { Clock } from "./time.ts";

export type Board = "adult" | "minor";
function hash(t: string): number {
  let x = 2166136261;
  for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0) / 4294967296;
}
interface Day { points: number; games: number }
const cache = new Map<string, Day>();
function dayOf(fest: string, name: string, day: number): Day {
  const id = `${fest}|${name}|${day}`, hit = cache.get(id);
  if (hit) return hit;
  const key = fest + name + day, keen = 0.2 + hash(name + "k") * 0.35;
  let points = 0, games = 0;
  for (const g of app.games) {
    const fixed = app.board.picks[g.id], max = fixed || g.xpMax, min = fixed || g.xpMin;
    if (hash(key + g.id) > keen) continue;
    points += g.id === "lyric" ? 50 * (1 + Math.floor(hash(`${key}l`) * 3)) : Math.round((min + (max - min) * hash(`${key + g.id}s`)) / 10) * 10;
    games++;
  }
  const out = { points, games };
  cache.set(id, out);
  return out;
}

const WHY = ["Round ended too fast", "Same score repeated", "Two phones at once"];
/** made-up alarm on some days of some players */
const alarm = (m: Model, board: Board, name: string, day: number, points: number) =>
  points > 250 && rnd(`flag|${m.id}|${board}|${name}|${day}`) < (m.long ? 0.05 : 0.09) ? pick(`why|${m.id}|${name}|${day}`, WHY) : null;

export interface Player { rank: number; name: string; points: number; games: number; days: number; flag: { key: string; why: string; date: string } | null }
/** An Under 18 player is shown as a number: even a nickname can say who somebody is. */
const shown = (m: Model, board: Board, name: string) => (board === "adult" ? name : `Player ${String(10 + (seeded(`u18|${m.id}|${name}`) % 89)).padStart(2, "0")}${"ABCDEFGHIJKLMNOPQRSTUVWX"[app.board.players.minor.indexOf(name)]}`);

export function ranking(m: Model, board: Board, from: number, to: number, checked: Record<string, true>): Player[] {
  return app.board.players[board].map((name) => {
    let points = 0, games = 0, days = 0, flag: Player["flag"] = null;
    for (let d = from; d <= to; d++) {
      const x = dayOf(m.id, name, d);
      points += x.points; games += x.games; if (x.points) days++;
      const why = alarm(m, board, name, d, x.points), key = `${m.id}:${board}:${m.f.days[d].date}:${shown(m, board, name)}`;
      // on a long season, alarms older than three days have been looked at
      if (why && !checked[key] && d > to - 3) flag = { key, why, date: m.f.days[d].date };
    }
    return { name: shown(m, board, name), points, games, days, flag, tie: hash(`${name}t`) };
  }).filter((p) => p.points > 0).sort((a, b) => b.points - a.points || a.tie - b.tie).map(({ tie: _, ...p }, i) => ({ ...p, rank: i + 1 }));
}

export type PrizeState = "running" | "collected" | "waiting" | "hold";
export interface Winner { key: string; date: string; name: string; points: number; state: PrizeState; flag: Player["flag"] }
/** Who led on each day so far, newest first. The last one is still running until 06:00. */
export function winners(m: Model, board: Board, until: string, clock: Clock, prizes: Record<string, "collected" | "waiting">, checked: Record<string, true>): Winner[] {
  return m.f.days.flatMap((d, i): Winner[] => {
    if (d.date > until || d.date > clock.date) return [];
    const top = ranking(m, board, i, i, checked)[0];
    if (!top) return [];
    const key = `${m.id}:${board}:${d.date}`, running = d.date === clock.date && clock.min < 1800;
    const age = m.f.days.findIndex((x) => x.date === clock.date) - i;
    const state: PrizeState = running ? "running" : prizes[key] ?? (top.flag ? "hold" : rnd(`prize|${key}`) < (age <= 1 ? 0.45 : 0.86) ? "collected" : "waiting");
    return [{ key, date: d.date, name: top.name, points: top.points, state, flag: top.flag }];
  }).reverse();
}
