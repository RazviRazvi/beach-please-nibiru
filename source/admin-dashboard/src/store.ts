import { createContext, useContext } from "react";
import { app } from "./data/app.ts";
import type { LiveReport } from "./data/live.ts";
import type { FestivalId, UgcData } from "./data/types.ts";
import type { ArtistMomentReel } from "./data/vision.ts";
import { model, type Model } from "./sim/model.ts";
import type { Triage } from "./sim/reports.ts";
import { DAY_END, addDays, dateInfo, firstDate, lastDate, type Clock, type Range } from "./sim/time.ts";

/* ───────────── sections and roles ───────────── */
export const SECTIONS = [
  { id: "vision", name: "Vision AI" },
  { id: "safety", name: "Safety" },
  { id: "overview", name: "Overview" },
  { id: "lineup", name: "Lineup" },
  { id: "tickets", name: "Tickets and revenue", short: "Tickets" },
  { id: "community", name: "Community" },
  { id: "activities", name: "Activities" },
  { id: "artists", name: "Artist content" },
  { id: "announcements", name: "Announcements" },
  { id: "admin", name: "Admin" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];
export type Role = "admin" | "operations" | "moderator";
export const ROLES: Record<Role, { name: string; line: string; sections: SectionId[] }> = {
  admin: { name: "Admin", line: "Everything, including roles and the audit log", sections: SECTIONS.map((s) => s.id) },
  operations: { name: "Operations", line: "Runs the site: numbers, line-up, sales, announcements", sections: ["overview", "lineup", "tickets", "community", "activities", "vision", "announcements"] },
  moderator: { name: "Moderator", line: "Looks after people and content: reports, clips, community", sections: ["overview", "community", "artists", "vision", "safety"] },
};

/* ───────────── what is kept in this browser ───────────── */
export interface AuditEntry { id: string; at: string; who: string; role: Role; action: string; detail: string; festival: FestivalId; demo: boolean }
export interface Draft { id: string; festival: FestivalId; title: string; body: string; audience: string; reach: number; at: string }
export type Preset = "today" | "yesterday" | "last7" | "festival" | "whole" | "last30" | "all" | "custom";
export interface RangeChoice { preset: Preset; from?: string; to?: string }
export interface Saved {
  role: Role; theme: "dark" | "light"; triage: Triage;
  /** leaderboard prizes and scores an admin has dealt with, by "festival:board:date" */
  prizes: Record<string, "collected" | "waiting">; checked: Record<string, true>; audit: AuditEntry[]; drafts: Draft[];
  moments: ArtistMomentReel[];
  clock: Partial<Record<FestivalId, Clock>>; range: Record<FestivalId, RangeChoice>;
}
const KEY = "banda-admin-v2";
export const fresh = (): Saved => ({ role: "admin", theme: "dark", triage: {}, prizes: {}, checked: {}, audit: [], drafts: [], moments: [], clock: {}, range: { bp: { preset: "today" }, nb: { preset: "today" } } });
export function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
    const s: Saved = { ...fresh(), ...raw, moments: Array.isArray(raw.moments) ? raw.moments : [] };
    return ROLES[s.role] ? s : fresh();
  } catch { return fresh(); }
}
export const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: nothing is kept */ } };

/* ───────────── the clock and the range ───────────── */
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h < 6 ? h * 60 + m + 1440 : h * 60 + m; };
export interface ClockOption { key: string; label: string; group: string; clock: Clock }
export function clockOptions(id: FestivalId): ClockOption[] {
  const f = app.festivals[id], appDate = f.days.find((d) => d.id === f.appDay)!, long = f.days.length > 14;
  const opt = (group: string, label: string, clock: Clock): ClockOption => ({ key: `${clock.date}@${clock.min}`, label, group, clock });
  // a season is too long to list every night: the first night of each Arena festival stands for it
  const firsts = f.days.filter((d, i) => d.event && f.days[i - 1]?.event !== d.event);
  return [
    opt("Same moment as the app", `${appDate.tag}, ${f.appTime}`, { date: appDate.date, min: toMin(f.appTime) }),
    ...(long
      ? [opt("The season", `Opening night, ${f.days[0].tag}`, { date: f.days[0].date, min: 1425 }), ...firsts.map((d) => opt("Arena nights, at 23:45", `${d.event}, ${d.tag}`, { date: d.date, min: 1425 }))]
      : f.days.flatMap((d) => [1080, 1425, 1560].map((min) => opt("Festival nights", `${d.tag}${min >= 1440 ? " night" : ""}, ${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`, { date: d.date, min })))),
    opt("Afterwards", long ? "Season over" : "Festival over", { date: lastDate(f), min: DAY_END }),
  ];
}
/** Beach, Please! opens on Saturday night at 23:45, when every section has something to show. NIBIRU opens at the app's own moment, day 22 of the season. */
export function defaultClock(id: FestivalId): Clock {
  const f = app.festivals[id];
  return f.days.length > 14 ? clockOptions(id)[0].clock : { date: f.days.find((d) => d.dow === "Sat")!.date, min: 1425 };
}
export const validClock = (c: Clock | undefined, id: FestivalId): c is Clock => !!c && app.festivals[id].days.some((d) => d.date === c.date);

export function resolveRange(c: RangeChoice, id: FestivalId, clock: Clock): Range {
  const f = app.festivals[id], first = f.days[0].date, start = firstDate(f);
  switch (c.preset) {
    case "yesterday": { const d = addDays(clock.date, -1); return { from: d, to: d }; }
    case "festival": return { from: first, to: clock.date };
    case "last7": return { from: addDays(clock.date, -6) < start ? start : addDays(clock.date, -6), to: clock.date };
    case "whole": return { from: first, to: lastDate(f) };
    case "last30": return { from: addDays(clock.date, -29) < start ? start : addDays(clock.date, -29), to: clock.date };
    case "all": return { from: start, to: clock.date };
    case "custom": if (c.from && c.to && c.from <= c.to && c.from >= start && c.to <= lastDate(f)) return { from: c.from, to: c.to }; return { from: clock.date, to: clock.date };
    default: return { from: clock.date, to: clock.date };
  }
}
export function rangeLabel(r: Range, id: FestivalId): string {
  const f = app.festivals[id], a = dateInfo(r.from, f), b = dateInfo(r.to, f);
  return r.from === r.to ? a.long : `${a.short} to ${b.short}`;
}

/* ───────────── context ───────────── */
export interface Ctx {
  id: FestivalId; m: Model; clock: Clock; range: Range; section: SectionId; saved: Saved; ugc: UgcData | null; ugcChecked: string | null;
  /** real reports from the app, for both festivals; liveNow is this computer's clock */
  live: LiveReport[]; liveNow: number; liveUp: boolean;
  answer: (r: LiveReport, change: { status?: LiveReport["status"]; team?: string; called112?: true }, what: string) => Promise<void>;
  go: (s: SectionId) => void;
  update: (fn: (s: Saved) => Saved) => void;
  log: (action: string, detail: string) => void;
  toast: (text: string) => void;
}
export const AppContext = createContext<Ctx | null>(null);
export function useApp(): Ctx {
  const c = useContext(AppContext);
  if (!c) throw new Error("no app context");
  return c;
}
export const getModel = model;
export const can = (role: Role, s: SectionId) => ROLES[role].sections.includes(s);
