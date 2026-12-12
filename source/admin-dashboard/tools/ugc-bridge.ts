/* A small read-only bridge to the banda-app server (port 8787).
   - GET only: nothing is ever changed in the app from here.
   - Fan names and handles are replaced by a made-up handle before anything reaches the browser.
   - When the server is off it answers 200 with { live: false }, so the dashboard can fall back to demo data quietly. */
import { createHash } from "node:crypto";
import type { Connect, Plugin } from "vite";
import type { ChallengeRow, ClipRow, PostRow, TrackRow, UgcData } from "../src/data/types.ts";

const API = process.env.BANDA_API ?? "http://localhost:8787";
type Raw = Record<string, any>;

const alias = (key: string) => "fan_" + createHash("sha256").update("banda-admin:" + key).digest("hex").slice(0, 5);

async function get(path: string): Promise<Raw> {
  const r = await fetch(`${API}/api/ugc/${path}`, { signal: AbortSignal.timeout(2000) });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return (await r.json()) as Raw;
}

async function load(): Promise<UgcData> {
  const [c, p, ch, t] = await Promise.all([get("clips"), get("posts"), get("challenges"), get("catalog")]);
  const clips = (c.clips as Raw[]).map((x): ClipRow => ({
    id: x.id, artist: x.artist, stage: x.stage ?? "", day: x.day ?? "", dayId: /^[sn]_([dn]\d+)_/.exec(x.setId ?? "")?.[1] ?? null, time: x.time ?? "",
    fan: alias(x.fanHandle || x.submissionId), kind: x.kind, song: x.song?.title ?? "", status: x.status, consent: "given", demo: !!x.demo, festival: x.festival,
    // a picture is only passed on for clips the app itself marks as demo: a real fan's clip stays in the app
    media: x.demo && x.kind === "photo" ? `/live/media/${x.id}/${x.file}` : null,
  }));
  const where = new Map(clips.map((x) => [x.id, x.festival]));
  return {
    live: true,
    clips,
    posts: (p.posts as Raw[]).map((x): PostRow => ({ id: x.id, artist: x.artist, platform: x.platform, clips: x.clipIds.length, lengthS: x.lengthS, status: x.status, views: x.metrics?.views ?? 0, festival: x.clipIds.map((i: string) => where.get(i)).find(Boolean) ?? null })),
    challenges: (ch.challenges as Raw[]).map((x): ChallengeRow => ({ id: x.id, artist: x.artist, prompt: x.prompt, entries: x.entries ?? 0, festival: x.festival })),
    tracks: (t.tracks as Raw[]).map((x): TrackRow => ({ id: x.id, artist: x.artist, title: x.title, released: !!x.released, demo: !!x.demo })),
  };
}

const middleware: Connect.NextHandleFunction = async (req, res, next) => {
  const url = (req.url ?? "").split("?")[0];
  if (!url.startsWith("/live/")) return next();
  if (req.method !== "GET") { res.statusCode = 405; res.end(); return; }
  if (url === "/live/ugc") {
    let body: UgcData;
    try { body = await load(); } catch { body = { live: false, clips: [], posts: [], challenges: [], tracks: [] }; }
    res.setHeader("content-type", "application/json");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify(body));
    return;
  }
  const m = /^\/live\/media\/(clip_[a-z0-9]+)\/(media\.(?:webp|jpe?g|png))$/.exec(url);
  if (m) {
    try {
      const all = (await get("clips")).clips as Raw[];
      if (all.some((x) => x.id === m[1] && x.demo)) {
        const r = await fetch(`${API}/api/ugc/clips/${m[1]}/${m[2]}`, { signal: AbortSignal.timeout(4000) });
        if (r.ok) {
          res.setHeader("content-type", r.headers.get("content-type") ?? "image/webp");
          res.setHeader("cache-control", "private, max-age=600");
          res.end(Buffer.from(await r.arrayBuffer()));
          return;
        }
      }
    } catch { /* falls through to 404 */ }
  }
  res.statusCode = 404;
  res.end();
};

export const ugcBridge = (): Plugin => ({
  name: "banda-ugc-bridge",
  configureServer(s) { s.middlewares.use(middleware); },
  configurePreviewServer(s) { s.middlewares.use(middleware); },
});
