/* Safety reports from the BANDA app, live. This is the demo's stand-in for a real control-room server.
   - The phone: POST /live/reports sends one, GET /live/reports/:id asks for the answer, POST /live/reports/:id/safe calls it off.
   - The dashboard (same origin only): GET /live/reports lists them, POST /live/reports/:id answers, POST /live/reports/clear empties the list.
   Reports are kept in data/live-reports.json (git-ignored), so a restart loses nothing. */
import { randomInt, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import type { Connect, Plugin } from "vite";
import { LIVE_KINDS, TEAMS, isDone, type LiveReport, type LiveStatus } from "../src/data/live.ts";

type Stored = LiveReport & { key: string };
const DIR = "data", FILE = `${DIR}/live-reports.json`, MAX = 500;
let list: Stored[] | null = null;
function all(): Stored[] {
  if (list) return list;
  try { list = JSON.parse(readFileSync(FILE, "utf8")) as Stored[]; } catch { list = []; }
  return list;
}
function keep() {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${FILE}.tmp`, JSON.stringify(list));
  renameSync(`${FILE}.tmp`, FILE);
}
const ALLOWED_KINDS = new Set<string>([...Object.keys(LIVE_KINDS), "guardian", "chat_report"]);
const CHARS = "ACDEFHJKMNPRTWXY34679"; // no letters or digits that look alike
const newCode = () => { for (;;) { const c = Array.from({ length: 4 }, () => CHARS[randomInt(CHARS.length)]).join(""); if (!all().some((r) => r.code === c && !isDone(r))) return c; } };
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "");
const forPhone = ({ id, code, status, team, called112 }: Stored) => ({ id, code, status, team, called112 });
const forDesk = ({ key: _key, ...r }: Stored): LiveReport => r;

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let s = "";
  for await (const chunk of req) { s += chunk; if (s.length > 4000) throw new Error("too long"); }
  const v: unknown = JSON.parse(s || "{}");
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not an object");
  return v as Record<string, unknown>;
}

const middleware: Connect.NextHandleFunction = async (req, res, next) => {
  const url = (req.url ?? "").split("?")[0];
  if (url !== "/live/reports" && !url.startsWith("/live/reports/")) return next();
  const origin = req.headers.origin, own = !origin || origin === `http://${req.headers.host}`;
  // the mockup runs on this computer (or is opened as a file, whose origin is "null")
  const phone = !!origin && (origin === "null" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  if (phone) { res.setHeader("access-control-allow-origin", origin!); res.setHeader("vary", "origin"); res.setHeader("access-control-allow-headers", "content-type"); res.setHeader("access-control-allow-methods", "GET, POST"); }
  const send = (code: number, v: unknown) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(v)); };
  if (!own && !phone) return send(403, { error: "origin" });
  if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
  const part = url.slice("/live/reports".length).split("/").filter(Boolean), get = req.method === "GET", post = req.method === "POST";
  try {
    if (get && !part.length) return own ? send(200, all().map(forDesk)) : send(403, { error: "dashboard only" });
    if (post && !part.length) {
      const b = await body(req), key = text(b.key, 40), kind = text(b.kind, 20), place = text(b.place, 60);
      if (key.length < 8 || !ALLOWED_KINDS.has(kind) || !place) return send(400, { error: "incomplete" });
      const again = all().find((r) => r.key === key); // a retry after a lost answer is the same report
      if (again) return send(200, forPhone(again));
      const now = Date.now();
      const r: Stored = { id: randomUUID(), key, code: newCode(), festival: b.festival === "nb" ? "nb" : "bp", u18: b.u18 === true, kind: kind as LiveReport["kind"], place, note: text(b.note, 400), at: now, status: "open", team: null, called112: false, changed: now };
      all().unshift(r);
      while (all().length > MAX) { const i = all().findLastIndex(isDone); if (i < 0) break; all().splice(i, 1); }
      keep();
      return send(201, forPhone(r));
    }
    if (post && part[0] === "clear" && part.length === 1) { if (!own) return send(403, { error: "dashboard only" }); list = []; keep(); return send(200, []); }
    const r = all().find((x) => x.id === part[0]);
    if (!r) return send(404, { error: "unknown report" });
    if (get && part.length === 1) return send(200, forPhone(r));
    if (post && part[1] === "safe" && part.length === 2) { if (!isDone(r)) { r.status = "safe"; r.changed = Date.now(); keep(); } return send(200, forPhone(r)); }
    if (post && part.length === 1) {
      if (!own) return send(403, { error: "dashboard only" });
      const b = await body(req), status = b.status as LiveStatus | undefined;
      if (r.status === "safe") return send(409, { error: "called off by the sender" });
      if (status !== undefined && !["open", "seen", "coming", "resolved"].includes(status)) return send(400, { error: "status" });
      if (b.team !== undefined && !(TEAMS as readonly unknown[]).includes(b.team)) return send(400, { error: "team" });
      if (status) r.status = status;
      if (typeof b.team === "string") r.team = b.team;
      if (b.called112 === true) { r.called112 = true; if (r.status === "open") r.status = "seen"; }
      r.changed = Date.now(); keep();
      return send(200, forDesk(r));
    }
    return send(405, { error: "method" });
  } catch { return send(400, { error: "bad request" }); }
};

export const liveReports = (): Plugin => ({
  name: "banda-live-reports",
  configureServer(s) { s.middlewares.use(middleware); },
  configurePreviewServer(s) { s.middlewares.use(middleware); },
});
