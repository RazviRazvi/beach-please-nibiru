/* Real fan content for artists ("the Jackpot").
   Stores, on disk under data/: the clips fans send to an artist (with consent, revocable), the artist's catalogue
   (official audio + timed lyrics + release info), song challenges, and the posts made from fan clips.
   Nothing here is invented: a clip exists only because a wristband-verified fan sent it. Demo clips are flagged demo: true. */
import { Hono, type Context } from "hono";
import { randomBytes, createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { z } from "zod";

const ROOT = path.resolve(process.cwd(), "data");
const DIRS = { clips: path.join(ROOT, "clips"), catalog: path.join(ROOT, "catalog"), challenges: path.join(ROOT, "challenges"), posts: path.join(ROOT, "posts") };
const MAX_FILE = 80 * 1024 * 1024;

const id = (p: string) => `${p}_${Date.now().toString(36)}${randomBytes(4).toString("hex")}`;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const safeId = (s: string) => /^[a-z]+_[a-z0-9]+$/i.test(s);
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".aac": "audio/aac", ".ogg": "audio/ogg" };
const extOf = (f: File) => {
  const e = path.extname(f.name || "").toLowerCase();
  if (MIME[e]) return e;
  const byType = Object.entries(MIME).find(([, t]) => t === f.type);
  return byType ? byType[0] : ".bin";
};

async function ensure() {
  await Promise.all(Object.values(DIRS).map((d) => mkdir(d, { recursive: true })));
}
async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}
async function list<T>(dir: string): Promise<T[]> {
  await ensure();
  const out: T[] = [];
  for (const name of await readdir(dir)) {
    const j = await readJson<T>(path.join(dir, name, "meta.json"));
    if (j) out.push(j);
  }
  return out;
}
async function saveFile(dir: string, base: string, f: File) {
  if (f.size > MAX_FILE) throw new Error(`${f.name} is larger than 80 MB`);
  const name = base + extOf(f);
  await writeFile(path.join(dir, name), Buffer.from(await f.arrayBuffer()));
  return name;
}
async function sendFile(c: Context, file: string) {
  try {
    const s = await stat(file);
    c.header("content-type", MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream");
    c.header("content-length", String(s.size));
    c.header("cache-control", "private, max-age=3600");
    return c.body(Readable.toWeb(createReadStream(file)) as ReadableStream);
  } catch {
    return c.notFound();
  }
}

/* ───────────── shapes ───────────── */
const ClipMeta = z.object({
  festival: z.enum(["bp", "nb"]),
  artist: z.string().min(1).max(80),
  setId: z.string().max(60).optional(),
  stage: z.string().max(40).optional(),
  day: z.string().max(40).optional(),
  time: z.string().max(10).optional(),
  fanName: z.string().max(40).default("Fan"),
  fanHandle: z.string().max(40).optional(),
  challengeId: z.string().max(60).optional(),
  demo: z.boolean().optional(),
  items: z
    .array(
      z.object({
        kind: z.enum(["photo", "video"]),
        label: z.string().max(80).optional(),
        durationS: z.number().optional(),
        time: z.string().max(10).optional(),
        song: z.object({ trackId: z.string().max(60).optional(), title: z.string().max(120), offsetS: z.number().optional(), confidence: z.number().optional() }).optional(),
        stats: z.record(z.string(), z.number()).optional(),
      }),
    )
    .max(16),
});
export type Clip = {
  id: string;
  submissionId: string;
  createdAt: number;
  festival: "bp" | "nb";
  artist: string;
  setId?: string;
  stage?: string;
  day?: string;
  time?: string;
  fanName: string;
  fanHandle?: string;
  challengeId?: string;
  demo?: boolean;
  kind: "photo" | "video";
  label?: string;
  durationS?: number;
  song?: { trackId?: string; title: string; offsetS?: number; confidence?: number };
  stats?: Record<string, number>;
  file: string;
  story?: string;
  status: "new" | "approved" | "featured" | "rejected";
  review?: Record<string, unknown>;
};
type Submission = { id: string; revokeHash: string; clipIds: string[]; createdAt: number };

const TrackMeta = z.object({
  artist: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  lrc: z.string().max(40_000).optional(),
  released: z.boolean().default(true),
  releaseDate: z.string().max(40).optional(),
  linkUrl: z.string().max(400).optional(),
  color: z.string().max(20).optional(),
  demo: z.boolean().optional(),
});
export type Track = z.infer<typeof TrackMeta> & { id: string; file: string; createdAt: number };

const ChallengeIn = z.object({
  festival: z.enum(["bp", "nb"]),
  artist: z.string().min(1).max(80),
  setId: z.string().max(60).optional(),
  trackId: z.string().max(60).optional(),
  songTitle: z.string().max(120).optional(),
  prompt: z.string().min(1).max(160),
  prize: z.string().max(120).optional(),
  endsAt: z.number().optional(),
});
export type Challenge = z.infer<typeof ChallengeIn> & { id: string; createdAt: number };

const PostMeta = z.object({
  artist: z.string().min(1).max(80),
  platform: z.enum(["tiktok", "instagram"]),
  caption: z.string().max(2200),
  clipIds: z.array(z.string()).max(64),
  cut: z.string().max(40),
  variant: z.string().max(40),
  lengthS: z.number(),
  collab: z.array(z.string().max(40)).max(5).optional(),
  trackId: z.string().max(60).optional(),
});
export type Post = z.infer<typeof PostMeta> & { id: string; createdAt: number; file?: string; status: "simulated" | "published"; note: string };

/** Until TikTok's Content Posting API and Instagram's Graph API are connected (an audited app, and a public URL for Instagram),
    posts are recorded and their numbers are simulated, and every response says so. */
export function connections() {
  return {
    tiktok: { connected: !!process.env.TIKTOK_ACCESS_TOKEN, needs: "TikTok Content Posting API: an audited app and the artist's OAuth token (TIKTOK_ACCESS_TOKEN)" },
    instagram: { connected: !!(process.env.IG_ACCESS_TOKEN && process.env.IG_USER_ID), needs: "Instagram Graph API: a Business or Creator account (IG_USER_ID, IG_ACCESS_TOKEN) and a public HTTPS URL for the video" },
  };
}

/** Simulated reach, labelled as such in every response: a deterministic curve from the post's age, cut and length. */
function simulatedMetrics(p: Post) {
  const hours = Math.max(0, (Date.now() - p.createdAt) / 3_600_000) + 0.25;
  let seed = 0;
  for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const r = (seed % 1000) / 1000;
  const cutBoost: Record<string, number> = { singalong: 1.35, multiangle: 1.5, drop: 1.25, frontrow: 1.1, best: 1, challenge: 1.4 };
  const lenBoost = p.lengthS <= 16 ? 1.25 : p.lengthS <= 31 ? 1 : 0.75;
  const variantBoost = p.variant.includes("hook-first") ? 1.2 : 1;
  const base = 1800 * (0.6 + r) * (cutBoost[p.cut] ?? 1) * lenBoost * variantBoost * (p.platform === "tiktok" ? 1.3 : 1);
  const views = Math.round(base * Math.log2(1 + hours * 3) * 6);
  return {
    simulated: true,
    views,
    likes: Math.round(views * (0.07 + r * 0.04)),
    shares: Math.round(views * (0.008 + r * 0.006)),
    soundUses: Math.round(views * (0.004 + r * 0.004)),
    streamsLift: Math.round(views * (0.012 + r * 0.01)),
    completion: Math.min(0.95, 0.42 + lenBoost * 0.2 + r * 0.1),
  };
}

/* ───────────── routes ───────────── */
export const ugc = new Hono();

// fans send clips (consent is the act of sending; the token lets them withdraw)
ugc.post("/clips", async (c) => {
  await ensure();
  const body = await c.req.parseBody({ all: true });
  let meta;
  try {
    meta = ClipMeta.parse(JSON.parse(String(body.meta ?? "{}")));
  } catch {
    return c.json({ error: "bad_meta" }, 400);
  }
  const submissionId = id("sub");
  const revokeToken = randomBytes(18).toString("hex");
  const clips: Clip[] = [];
  let story: string | undefined;
  try {
    const storyFile = body.story;
    for (let i = 0; i < meta.items.length; i++) {
      const f = body[`media_${i}`];
      if (!(f instanceof File)) continue;
      const cid = id("clip");
      const dir = path.join(DIRS.clips, cid);
      await mkdir(dir, { recursive: true });
      const file = await saveFile(dir, "media", f);
      if (storyFile instanceof File && i === 0) story = await saveFile(dir, "story", storyFile);
      const it = meta.items[i];
      const clip: Clip = {
        id: cid, submissionId, createdAt: Date.now(), festival: meta.festival, artist: meta.artist, setId: meta.setId, stage: meta.stage, day: meta.day,
        time: it.time ?? meta.time, fanName: meta.fanName, fanHandle: meta.fanHandle?.replace(/^@/, ""), challengeId: meta.challengeId, demo: meta.demo,
        kind: it.kind, label: it.label, durationS: it.durationS, song: it.song, stats: it.stats, file, story: i === 0 ? story : undefined, status: "new",
      };
      await writeFile(path.join(dir, "meta.json"), JSON.stringify(clip));
      clips.push(clip);
    }
  } catch (e) {
    return c.json({ error: "save", message: e instanceof Error ? e.message : "could not save" }, 413);
  }
  if (!clips.length) return c.json({ error: "no_media" }, 400);
  const sub: Submission = { id: submissionId, revokeHash: hash(revokeToken), clipIds: clips.map((x) => x.id), createdAt: Date.now() };
  await mkdir(path.join(ROOT, "submissions"), { recursive: true });
  await writeFile(path.join(ROOT, "submissions", `${submissionId}.json`), JSON.stringify(sub));
  console.log(`[ugc] ${clips.length} clip(s) for ${meta.artist} from ${meta.fanName}${meta.demo ? " (demo)" : ""}`);
  return c.json({ submissionId, revokeToken, clips });
});

// the fan withdraws: every clip of the submission is deleted
ugc.delete("/submissions/:id", async (c) => {
  const sid = c.req.param("id");
  if (!safeId(sid)) return c.json({ error: "bad_id" }, 400);
  const sub = await readJson<Submission>(path.join(ROOT, "submissions", `${sid}.json`));
  if (!sub || sub.revokeHash !== hash(c.req.header("x-revoke-token") ?? "")) return c.json({ error: "forbidden" }, 403);
  for (const cid of sub.clipIds) if (safeId(cid)) await rm(path.join(DIRS.clips, cid), { recursive: true, force: true });
  await rm(path.join(ROOT, "submissions", `${sid}.json`), { force: true });
  console.log(`[ugc] submission ${sid} withdrawn by the fan`);
  return c.json({ ok: true });
});

ugc.get("/clips", async (c) => {
  const artist = c.req.query("artist"), festival = c.req.query("festival");
  const clips = (await list<Clip>(DIRS.clips)).filter((x) => (!artist || x.artist === artist) && (!festival || x.festival === festival)).sort((a, b) => a.createdAt - b.createdAt);
  return c.json({ clips });
});

ugc.patch("/clips/:id", async (c) => {
  const cid = c.req.param("id");
  if (!safeId(cid)) return c.json({ error: "bad_id" }, 400);
  const file = path.join(DIRS.clips, cid, "meta.json");
  const clip = await readJson<Clip>(file);
  if (!clip) return c.notFound();
  const patch = z
    .object({
      status: z.enum(["new", "approved", "featured", "rejected"]).optional(),
      review: z.record(z.string(), z.unknown()).optional(),
      song: z.object({ trackId: z.string().max(60).optional(), title: z.string().max(120), offsetS: z.number().optional(), confidence: z.number().optional() }).optional(),
    })
    .parse(await c.req.json());
  Object.assign(clip, patch);
  await writeFile(file, JSON.stringify(clip));
  return c.json({ clip });
});

ugc.get("/clips/:id/:name", async (c) => {
  const cid = c.req.param("id"), name = c.req.param("name");
  if (!safeId(cid) || !/^(media|story)\.[a-z0-9]+$/.test(name)) return c.notFound();
  return sendFile(c, path.join(DIRS.clips, cid, name));
});

// the artist's catalogue: official audio, timed lyrics, release info
ugc.get("/catalog", async (c) => {
  const artist = c.req.query("artist");
  const tracks = (await list<Track>(DIRS.catalog)).filter((t) => !artist || t.artist === artist).sort((a, b) => a.createdAt - b.createdAt);
  return c.json({ tracks });
});
ugc.post("/catalog", async (c) => {
  await ensure();
  const body = await c.req.parseBody();
  let meta;
  try {
    meta = TrackMeta.parse(JSON.parse(String(body.meta ?? "{}")));
  } catch {
    return c.json({ error: "bad_meta" }, 400);
  }
  const audio = body.audio;
  if (!(audio instanceof File)) return c.json({ error: "no_audio" }, 400);
  const tid = id("track");
  const dir = path.join(DIRS.catalog, tid);
  await mkdir(dir, { recursive: true });
  const file = await saveFile(dir, "audio", audio);
  const track: Track = { ...meta, id: tid, file, createdAt: Date.now() };
  await writeFile(path.join(dir, "meta.json"), JSON.stringify(track));
  return c.json({ track });
});
ugc.patch("/catalog/:id", async (c) => {
  const tid = c.req.param("id");
  if (!safeId(tid)) return c.json({ error: "bad_id" }, 400);
  const file = path.join(DIRS.catalog, tid, "meta.json");
  const t = await readJson<Track>(file);
  if (!t) return c.notFound();
  Object.assign(t, TrackMeta.partial().parse(await c.req.json()));
  await writeFile(file, JSON.stringify(t));
  return c.json({ track: t });
});
ugc.delete("/catalog/:id", async (c) => {
  const tid = c.req.param("id");
  if (!safeId(tid)) return c.json({ error: "bad_id" }, 400);
  await rm(path.join(DIRS.catalog, tid), { recursive: true, force: true });
  return c.json({ ok: true });
});
ugc.get("/catalog/:id/:name", async (c) => {
  const tid = c.req.param("id"), name = c.req.param("name");
  if (!safeId(tid) || !/^audio\.[a-z0-9]+$/.test(name)) return c.notFound();
  return sendFile(c, path.join(DIRS.catalog, tid, name));
});

// song challenges
ugc.get("/challenges", async (c) => {
  const festival = c.req.query("festival");
  const now = Date.now();
  const all = (await list<Challenge>(DIRS.challenges)).filter((x) => (!festival || x.festival === festival) && (!x.endsAt || x.endsAt > now));
  const clips = await list<Clip>(DIRS.clips);
  const withBoard = all.map((ch) => {
    const mine = clips.filter((x) => x.challengeId === ch.id && x.status !== "rejected");
    const byFan = new Map<string, { fan: string; clips: number; featured: number }>();
    for (const x of mine) {
      const k = x.fanHandle || x.fanName;
      const e = byFan.get(k) ?? { fan: k, clips: 0, featured: 0 };
      e.clips++;
      if (x.status === "featured") e.featured++;
      byFan.set(k, e);
    }
    return { ...ch, entries: mine.length, board: [...byFan.values()].sort((a, b) => b.featured - a.featured || b.clips - a.clips).slice(0, 10) };
  });
  return c.json({ challenges: withBoard });
});
ugc.post("/challenges", async (c) => {
  await ensure();
  const ch: Challenge = { ...ChallengeIn.parse(await c.req.json()), id: id("ch"), createdAt: Date.now() };
  await mkdir(path.join(DIRS.challenges, ch.id), { recursive: true });
  await writeFile(path.join(DIRS.challenges, ch.id, "meta.json"), JSON.stringify(ch));
  return c.json({ challenge: ch });
});
ugc.delete("/challenges/:id", async (c) => {
  const cid = c.req.param("id");
  if (!safeId(cid)) return c.json({ error: "bad_id" }, 400);
  await rm(path.join(DIRS.challenges, cid), { recursive: true, force: true });
  return c.json({ ok: true });
});

// posts made from fan clips, and how they did
ugc.get("/connections", (c) => c.json(connections()));
ugc.get("/posts", async (c) => {
  const artist = c.req.query("artist");
  const posts = (await list<Post>(DIRS.posts)).filter((p) => !artist || p.artist === artist).sort((a, b) => b.createdAt - a.createdAt);
  return c.json({ posts: posts.map((p) => ({ ...p, metrics: simulatedMetrics(p) })) });
});
ugc.post("/posts", async (c) => {
  await ensure();
  const body = await c.req.parseBody();
  let meta;
  try {
    meta = PostMeta.parse(JSON.parse(String(body.meta ?? "{}")));
  } catch {
    return c.json({ error: "bad_meta" }, 400);
  }
  const pid = id("post");
  const dir = path.join(DIRS.posts, pid);
  await mkdir(dir, { recursive: true });
  const video = body.video;
  const file = video instanceof File ? await saveFile(dir, "video", video) : undefined;
  const conn = connections()[meta.platform];
  const post: Post = {
    ...meta, id: pid, createdAt: Date.now(), file, status: "simulated",
    note: conn.connected
      ? `${meta.platform === "tiktok" ? "TikTok" : "Instagram"} is configured, but publishing from this local demo is off: the video needs a public HTTPS URL. Recorded only.`
      : `Not sent: ${conn.needs}. Recorded, with simulated numbers.`,
  };
  await writeFile(path.join(dir, "meta.json"), JSON.stringify(post));
  // the clips used in a post become "featured", so their fans see it (and the challenge board counts it)
  for (const cid of meta.clipIds) {
    if (!safeId(cid)) continue;
    const f = path.join(DIRS.clips, cid, "meta.json");
    const clip = await readJson<Clip>(f);
    if (clip && clip.status !== "rejected") {
      clip.status = "featured";
      await writeFile(f, JSON.stringify(clip));
    }
  }
  return c.json({ post: { ...post, metrics: simulatedMetrics(post) } });
});
ugc.get("/posts/:id/:name", async (c) => {
  const pid = c.req.param("id"), name = c.req.param("name");
  if (!safeId(pid) || !/^video\.[a-z0-9]+$/.test(name)) return c.notFound();
  return sendFile(c, path.join(DIRS.posts, pid, name));
});

// what a fan sees about their own clips
ugc.get("/submissions/:id", async (c) => {
  const sid = c.req.param("id");
  if (!safeId(sid)) return c.json({ error: "bad_id" }, 400);
  const sub = await readJson<Submission>(path.join(ROOT, "submissions", `${sid}.json`));
  if (!sub) return c.notFound();
  const clips = (await Promise.all(sub.clipIds.map((cid) => readJson<Clip>(path.join(DIRS.clips, cid, "meta.json"))))).filter(Boolean) as Clip[];
  return c.json({ id: sid, statuses: clips.map((x) => ({ id: x.id, status: x.status })) });
});
