// Hands out the lights of the meetups (source/artist-filters/meetup_beacon.js): no two meetups that are on at the same time get the same one.
// Kept in memory only: a light is free again when the people have met, or after six hours. No names are stored, only the id of the meeting place.
// With every light in use, one may repeat, but only at a different meeting place.
const HOURS = 6 * 3600e3, taken = new Map(); // key -> { festival, place, light, until }
const LIGHT = /^[a-z]{3,8}(\+[a-z]{3,8})?$/;

export async function beacons(req, res, next) {
  const url = (req.url ?? "").split("?")[0];
  if (url !== "/live/beacons" && !url.startsWith("/live/beacons/")) return next();
  const origin = req.headers.origin;
  if (origin && origin !== "null" && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) { res.writeHead(403).end(); return; }
  if (origin) { res.setHeader("access-control-allow-origin", origin); res.setHeader("vary", "origin"); res.setHeader("access-control-allow-headers", "content-type"); res.setHeader("access-control-allow-methods", "POST"); }
  const send = (code, v) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(v)); };
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  if (req.method !== "POST") return send(405, { error: "method" });
  const now = Date.now();
  for (const [k, v] of taken) if (v.until < now) taken.delete(k);
  const part = url.slice("/live/beacons".length).split("/").filter(Boolean);
  if (part.length === 2 && part[1] === "end") { taken.delete(part[0]); return send(200, { ok: true }); }
  if (part.length) return send(404, { error: "unknown" });
  try {
    let s = "";
    for await (const c of req) { s += c; if (s.length > 4000) throw new Error("too long"); }
    const b = JSON.parse(s), key = String(b.key ?? ""), festival = b.festival === "nb" ? "nb" : "bp";
    const choices = Array.isArray(b.choices) ? b.choices.filter((x) => typeof x === "string" && LIGHT.test(x)).slice(0, 60) : [];
    if (!/^[a-z0-9]{8,40}$/.test(key) || !choices.length) return send(400, { error: "incomplete" });
    const place = String(b.place ?? "").slice(0, 40), others = [...taken].filter(([k, v]) => k !== key && v.festival === festival).map(([, v]) => v);
    const not = (list) => { const busy = new Set(list.map((v) => v.light)); return choices.find((x) => !busy.has(x)); };
    const light = not(others) ?? not(others.filter((v) => v.place === place));
    if (!light) return send(409, { error: "every light is in use" });
    if (taken.size < 5000 || taken.has(key)) taken.set(key, { festival, place, light, until: now + HOURS });
    return send(200, { light });
  } catch { return send(400, { error: "bad request" }); }
}
