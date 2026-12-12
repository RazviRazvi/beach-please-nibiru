/* BANDA Artist Studio: the artist's (and the label's) side of the Jackpot.
   Real fans send their clips from a set (with consent, credit and the right to withdraw). Here the artist's team sees them
   grouped by set and song, has them ranked, gets ready-made cuts on the official track, and posts them with the fans credited.
   Built on the V8 mockup's own design system (the .banda-app tokens and components). */
import { api, clipUrl, postUrl, trackUrl, type Challenge, type Clip, type CopyVariant, type Post, type Review, type Track } from "./api";
import { ENV_RATE, align, analyse, crowdPeak, decode, demoTrack, locate, trackInfo, type TrackInfo } from "./audio";
import { artists, minutes } from "./tagging";
import { VARIANTS, deviceReview, editFromClips, fitLength, localCopy, type Variant } from "./cut";
import { parseLrc } from "./lyrics";
import { FORMATS, Reel, TEMPLATES, brandReady, type FaceBox, type Format } from "../story/renderer";
import { Player } from "../story/player";
import { shotFromUrl, shotFromVideoUrl, type Shot } from "../story/media";

type Fest = "bp" | "nb";
type Tab = "inbox" | "cuts" | "catalog" | "challenges" | "results";
type CutId = "best" | "singalong" | "frontrow" | "drop" | "multiangle" | "challenge";
type CutCfg = { variant: Variant; format: Format; lengthS: 15 | 30 | 60 };
type Live = { reel: Reel; player: Player; cv: HTMLCanvasElement; clips: Clip[]; trackId?: string; playing: boolean; file?: File; exporting?: number };

/* eslint-disable @typescript-eslint/no-explicit-any */
const win = window as any;
const D = () => win.V6_DATA;
const L = () => win.V6_LOGIC;
const icon = (n: string) => win.V6_ICONS.svg(n);
/* eslint-enable @typescript-eslint/no-explicit-any */
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pct = (v?: number) => `${Math.round((v ?? 0) * 100)}`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const num = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n));

const prefs = JSON.parse(localStorage.getItem("banda.artist.prefs") ?? "{}") as Partial<CutCfg>;
const qs = new URLSearchParams(location.search);
const A = {
  fest: (qs.get("fest") === "nb" ? "nb" : "bp") as Fest,
  artist: qs.get("artist") ?? "",
  tab: (qs.get("tab") as Tab) || "inbox",
  filter: "all" as "all" | Clip["status"],
  clips: [] as Clip[],
  festClips: [] as Clip[],
  tracks: [] as Track[],
  challenges: [] as Challenge[],
  posts: [] as Post[],
  conns: null as null | Record<"tiktok" | "instagram", { connected: boolean; needs: string }>,
  ai: false,
  busy: "" as string,
  shots: new Map<string, Shot>(),
  peaks: new Map<string, { start: number; lift: number }>(),
  envs: new Map<string, Float32Array>(),
  infos: new Map<string, TrackInfo>(),
  faces: new Map<string, FaceBox[]>(),
  blur: false,
  template: "artist" as string,
  cfg: new Map<CutId, CutCfg>(),
  live: new Map<CutId, Live>(),
};
const defaultCfg = (): CutCfg => ({ variant: prefs.variant ?? "hook-first", format: prefs.format ?? "pov", lengthS: prefs.lengthS ?? 15 });
const cfgOf = (id: CutId) => {
  if (!A.cfg.has(id)) A.cfg.set(id, { ...defaultCfg(), ...(id === "singalong" ? { format: "louder" as Format } : id === "multiangle" ? { format: "story" as Format } : id === "challenge" ? { format: "lyrics" as Format } : {}) });
  return A.cfg.get(id)!;
};

/* ───────────── data ───────────── */
async function load() {
  const [festClips, challenges, conns, health] = await Promise.all([
    api.clips(undefined, A.fest).then((r) => r.clips).catch(() => [] as Clip[]),
    api.challenges(A.fest).then((r) => r.challenges).catch(() => [] as Challenge[]),
    api.connections().catch(() => null),
    api.health().catch(() => ({ ok: false, ai: false })),
  ]);
  A.festClips = festClips;
  if (!A.artist || !artists(A.fest).some((a) => a.name === A.artist)) A.artist = defaultArtist();
  A.clips = festClips.filter((c) => c.artist === A.artist);
  A.challenges = challenges.filter((c) => c.artist === A.artist);
  A.conns = conns;
  A.ai = health.ai;
  const [tracks, posts] = await Promise.all([
    api.catalog(A.artist).then((r) => r.tracks).catch(() => [] as Track[]),
    api.posts(A.artist).then((r) => r.posts).catch(() => [] as Post[]),
  ]);
  A.tracks = tracks;
  A.posts = posts;
}

function defaultArtist() {
  const counts = new Map<string, number>();
  for (const c of A.festClips) counts.set(c.artist, (counts.get(c.artist) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) return top;
  const day = L().storyDay().id;
  return (D().sets as { day: string; headliner: boolean; artist: string }[]).find((s) => s.day === day && s.headliner)?.artist ?? (D().sets[0]?.artist as string);
}

async function shotOf(c: Clip) {
  if (!A.shots.has(c.id)) {
    try {
      A.shots.set(c.id, c.kind === "video" ? await shotFromVideoUrl(clipUrl(c), c.label) : await shotFromUrl(clipUrl(c), c.label ?? ""));
    } catch {
      return null;
    }
  }
  return A.shots.get(c.id)!;
}
async function soundOf(c: Clip) {
  if (c.kind !== "video") return null;
  if (!A.envs.has(c.id)) {
    const buf = await decode(clipUrl(c));
    if (!buf) return null;
    const a = analyse(buf);
    A.envs.set(c.id, a.onset);
    const p = crowdPeak(a.rms);
    A.peaks.set(c.id, { start: p.start, lift: p.lift });
  }
  return { onset: A.envs.get(c.id)!, peak: A.peaks.get(c.id)! };
}
async function infoOf(t: Track) {
  if (!A.infos.has(t.id)) {
    const i = await trackInfo(t.id, trackUrl(t));
    if (i) A.infos.set(t.id, i);
  }
  return A.infos.get(t.id) ?? null;
}

let fontsP: Promise<unknown> | null = null;
const fontsReady = () =>
  (fontsP ??= Promise.all(['400 100px "Anton"', '600 40px "Geist Variable"', '800 40px "Geist Variable"', '700 40px "Inter Tight Variable"', '800 100px "Inter Tight Variable"'].map((f) => document.fonts.load(f, "AĂȘȚ▼●→♪"))).then(brandReady).catch(() => undefined));

/* ───────────── shell ───────────── */
const root = document.getElementById("artist-root")!;

function toast(text: string) {
  const t = document.getElementById("ad-toast");
  if (!t) return;
  t.textContent = text;
  t.classList.add("is-on");
  clearTimeout(Number(t.dataset.timer));
  t.dataset.timer = String(setTimeout(() => t.classList.remove("is-on"), 3200));
}

function shell() {
  const list = artists(A.fest).sort((a, b) => {
    const ca = A.festClips.filter((c) => c.artist === a.name).length, cb = A.festClips.filter((c) => c.artist === b.name).length;
    return cb - ca || Number(b.headliner) - Number(a.headliner) || a.name.localeCompare(b.name);
  });
  const conn = (k: "tiktok" | "instagram", label: string) =>
    `<span class="ad-conn${A.conns?.[k].connected ? " is-on" : ""}" title="${esc(A.conns?.[k].needs ?? "")}">${icon(k)}<span>${label}: ${A.conns?.[k].connected ? "connected" : "not connected"}</span></span>`;
  const tabs: [Tab, string, string][] = [
    ["inbox", "Fan clips", String(A.clips.length)],
    ["cuts", "Auto-cuts", ""],
    ["catalog", "Catalogue", String(A.tracks.length)],
    ["challenges", "Challenges", String(A.challenges.length)],
    ["results", "Results", String(A.posts.length)],
  ];
  root.innerHTML =
    `<div class="banda-app ad" data-theme="dark" data-festival="${A.fest}">` +
    `<header class="ad-top">` +
    `<div class="ad-brand"><img src="${A.fest === "bp" ? "/brand/bp-logo-tight.svg" : "/brand/nibiru-logo.svg"}" alt="" class="ad-brand__logo ad-brand__logo--${A.fest}"><div><p class="ad-brand__name">Artist Studio</p><p class="ad-brand__line">Real fans' clips, cut on your song, posted with their credit</p></div></div>` +
    `<div class="seg ad-fest" role="tablist">${(["bp", "nb"] as Fest[]).map((f) => `<button type="button" class="seg__opt${f === A.fest ? " is-on" : ""}" data-ad="fest" data-v="${f}">${f === "bp" ? "Beach, Please!" : "NIBIRU"}</button>`).join("")}</div>` +
    `<label class="ad-artist"><span>Artist</span><select data-ad="artist">${list.map((a) => `<option value="${esc(a.name)}"${a.name === A.artist ? " selected" : ""}>${esc(a.name)}${A.festClips.some((c) => c.artist === a.name) ? ` · ${A.festClips.filter((c) => c.artist === a.name).length} clips` : ""}</option>`).join("")}</select></label>` +
    `<div class="ad-conns">${conn("tiktok", "TikTok")}${conn("instagram", "Instagram")}<span class="ad-conn${A.ai ? " is-on" : ""}">${icon("spark")}<span>Claude: ${A.ai ? "on" : "off (on-device)"}</span></span></div>` +
    `</header>` +
    `<nav class="ad-tabs">${tabs.map(([id, label, n]) => `<button type="button" class="ad-tab${id === A.tab ? " is-on" : ""}" data-ad="tab" data-v="${id}">${label}${n && n !== "0" ? `<b>${n}</b>` : ""}</button>`).join("")}<a class="ad-tab ad-tab--link" href="/" target="_blank" rel="noopener">${icon("external")}Fan app</a></nav>` +
    `<main class="ad-main" id="ad-main"></main>` +
    `<div id="ad-modal"></div><div class="ad-toast" id="ad-toast" role="status"></div>` +
    `</div>`;
  renderTab();
}

function renderTab() {
  stopAll();
  const main = document.getElementById("ad-main");
  if (!main) return;
  if (A.tab === "inbox") main.innerHTML = inboxHTML();
  else if (A.tab === "cuts") {
    main.innerHTML = cutsHTML();
    void buildCuts();
  } else if (A.tab === "catalog") {
    main.innerHTML = catalogHTML();
    void analyseCatalog();
  } else if (A.tab === "challenges") main.innerHTML = challengesHTML();
  else main.innerHTML = resultsHTML();
}

/* ───────────── inbox ───────────── */
function inboxHTML() {
  const shown = A.clips.filter((c) => A.filter === "all" || c.status === A.filter);
  const bySet = new Map<string, Clip[]>();
  for (const c of shown) bySet.set(c.setId ?? "?", [...(bySet.get(c.setId ?? "?") ?? []), c]);
  const sets = D().sets as { id: string; time: string; end: string; stageId: string; day: string }[];
  const head =
    `<div class="ad-bar">` +
    `<div class="seg ad-filter">${(["all", "new", "approved", "featured", "rejected"] as const).map((f) => `<button type="button" class="seg__opt${f === A.filter ? " is-on" : ""}" data-ad="filter" data-v="${f}">${f[0].toUpperCase() + f.slice(1)} ${f === "all" ? A.clips.length : A.clips.filter((c) => c.status === f).length}</button>`).join("")}</div>` +
    `<div class="ad-bar__end">` +
    (A.clips.length ? `<button type="button" class="btn btn--primary btn--sm" data-ad="rank"${A.busy ? " disabled" : ""}>${icon("spark")}<span>${A.busy === "rank" ? "Ranking…" : A.ai ? "Rank with Claude" : "Rank on device"}</span></button>` : "") +
    `<button type="button" class="btn btn--secondary btn--sm" data-ad="demo-clips"${A.busy ? " disabled" : ""}>${icon("image")}<span>${A.busy === "demo" ? "Adding…" : "Add demo clips"}</span></button>` +
    `</div></div>`;
  if (!A.clips.length)
    return (
      head +
      `<div class="empty ad-empty"><span class="empty__icon">${icon("camera")}</span><h2 class="empty__title">No fan clips for ${esc(A.artist)} yet</h2>` +
      `<p class="empty__line">Fans send them from the app after the set (Activities › Story › Send to ${esc(A.artist)}). For a demo, add a few clearly-marked demo clips made from the festival's official photos.</p></div>`
    );
  return (
    head +
    [...bySet.entries()]
      .map(([setId, clips]) => {
        const s = sets.find((x) => x.id === setId);
        const songs = new Map<string, Clip[]>();
        for (const c of clips) songs.set(c.song?.title ?? "Song not identified", [...(songs.get(c.song?.title ?? "Song not identified") ?? []), c]);
        return (
          `<section class="section ad-set"><div class="section__head"><h2 class="section__title">${esc(clips[0].stage ?? s?.stageId ?? "Set")} · ${esc(s ? `${s.time}–${s.end}` : "")} · ${esc(clips[0].day ?? "")}</h2><span class="section__aside">${clips.length} clip${clips.length === 1 ? "" : "s"}</span></div>` +
          [...songs.entries()].map(([song, cs]) => `<h3 class="ad-song">${icon("music")}${esc(song)}</h3><div class="ad-grid">${cs.map(clipCard).join("")}</div>`).join("") +
          `</section>`
        );
      })
      .join("")
  );
}

function clipCard(c: Clip) {
  const r = c.review;
  const media = c.kind === "video" ? `<video src="${clipUrl(c)}" muted playsinline preload="metadata" loop data-ad="hover-play"></video>` : `<img src="${clipUrl(c)}" alt="" loading="lazy">`;
  const songNote = c.song ? (c.song.confidence ? `matched by sound · ${pct(c.song.confidence)}%` : "from the set time") : "";
  const statusBtn = (s: Clip["status"], label: string, ic: string) => `<button type="button" class="ad-mini${c.status === s ? " is-on" : ""}" data-ad="status" data-id="${c.id}" data-v="${s}">${icon(ic)}<span>${label}</span></button>`;
  return (
    `<article class="card ad-clip ad-clip--${c.status}">` +
    `<div class="ad-clip__media">${media}${c.kind === "video" ? `<span class="ad-pill">${icon("play")}${Math.round(c.durationS ?? 0)}s</span>` : ""}${c.demo ? `<span class="ad-pill ad-pill--demo">DEMO</span>` : ""}${r?.privacy ? `<span class="ad-pill ad-pill--warn">${icon("eye_off")}Private info</span>` : ""}</div>` +
    `<div class="ad-clip__body">` +
    `<p class="ad-clip__fan">${icon("verified")}<span>${esc(c.fanHandle ? "@" + c.fanHandle : c.fanName)}</span><span class="ad-dim">· ${esc(c.time ?? "")}</span></p>` +
    (c.song ? `<p class="ad-clip__song">${icon("music")}<span>${esc(c.song.title)}</span><span class="ad-dim">${songNote}</span></p>` : "") +
    (r
      ? `<div class="ad-scores"><span>Energy <b>${pct(r.energy)}</b></span><span>Sing-along <b>${pct(r.singalong)}</b></span><span>Front row <b>${pct(r.frontRow)}</b></span><span>Drop <b>${pct(r.dropMoment)}</b></span></div>` +
        `<p class="ad-clip__note">${esc(r.note)} · faces: ${esc(r.faces)} · ${r.source === "claude" ? "Claude" : "on device"}</p>`
      : `<p class="ad-clip__note ad-dim">Not ranked yet</p>`) +
    `<div class="ad-clip__actions">${statusBtn("approved", "Approve", "check")}${statusBtn("featured", "Feature", "star")}${statusBtn("rejected", "Reject", "x")}</div>` +
    `</div></article>`
  );
}

async function rank() {
  if (A.busy) return;
  A.busy = "rank";
  renderTab();
  try {
    const todo = A.clips.filter((c) => c.status !== "rejected");
    for (const c of todo) await soundOf(c).catch(() => null);
    // which official song each video is, and where in it, by its sound (clips that came in without a confident match)
    const infos = (await Promise.all(A.tracks.map(infoOf))).filter(Boolean) as TrackInfo[];
    let matched = 0;
    for (const c of todo) {
      const env = A.envs.get(c.id);
      if (!env || !infos.length || (c.song?.confidence ?? 0) > 0.3) continue;
      const needle = env.slice(0, Math.min(env.length, 12 * ENV_RATE));
      let best: { info: TrackInfo; offset: number; score: number } | null = null;
      for (const i of infos) {
        const r = locate(needle, i.onset);
        if (!best || r.score > best.score) best = { info: i, offset: r.offset, score: r.score };
      }
      if (best && best.score >= 0.18) {
        const t = A.tracks.find((x) => x.id === best!.info.id)!;
        c.song = { trackId: t.id, title: t.title, offsetS: Math.round(best.offset * 10) / 10, confidence: Math.round(best.score * 100) / 100 };
        await api.saveSong(c.id, c.song).catch(() => {});
        matched++;
      }
    }
    if (matched) toast(`Matched ${matched} video${matched === 1 ? "" : "s"} to your songs by sound`);
    const shots = await Promise.all(todo.map((c) => shotOf(c)));
    let reviews: Map<string, Review> = new Map();
    if (A.ai) {
      try {
        const r = await api.review({ artist: A.artist, festival: A.fest, clips: todo.map((c, i) => ({ id: c.id, kind: c.kind, image: shots[i]?.still ?? "", label: c.label })).filter((x) => x.image) });
        reviews = new Map(r.reviews.map((x) => [x.id, { ...x, source: "claude" as const }]));
      } catch (e) {
        toast(`Claude couldn't rank them (${e instanceof Error ? e.message : "error"}); ranked on the device.`);
      }
    }
    for (const c of todo) {
      const rv = reviews.get(c.id) ?? deviceReview(c, A.peaks.get(c.id)?.lift);
      c.review = rv;
      await api.saveReview(c.id, rv).catch(() => {});
    }
    toast(`Ranked ${todo.length} clips`);
  } finally {
    A.busy = "";
    renderTab();
  }
}

/** Demo clips, clearly marked: the festival's official photos, sent as if by three fans during the artist's set. */
async function demoClips() {
  if (A.busy) return;
  A.busy = "demo";
  renderTab();
  try {
    const set = (D().sets as { id: string; artist: string; stageId: string; day: string; time: string; end: string }[]).find((s) => s.artist === A.artist);
    if (!set) throw new Error("No set for this artist");
    const M = win.V6_MEDIA;
    const keys = A.fest === "bp" ? ["photo_bp_wide", "photo_bp_1", "photo_bp_2", "photo_bp_3", "photo_bp_4", "photo_set_2", "photo_set_5"] : ["photo_nibiru_4", "photo_nibiru_1", "photo_nibiru_2", "photo_nibiru_3", "photo_nibiru_wide", "photo_set_2", "photo_set_5"];
    const fans = [
      { name: "Demo fan · Ana", handle: "demo_ana" },
      { name: "Demo fan · Radu", handle: "demo_radu" },
      { name: "Demo fan · Ioana", handle: "" },
    ];
    const start = minutes(set.time), end = Math.max(start + 20, minutes(set.end) <= start ? minutes(set.end) + 1440 : minutes(set.end));
    const titles = A.tracks.map((t) => t.title);
    for (let f = 0; f < fans.length; f++) {
      const form = new FormData();
      const mine = keys.filter((_, i) => i % fans.length === f);
      const items = [];
      for (let i = 0; i < mine.length; i++) {
        const blob = await (await fetch(M[mine[i]])).blob();
        form.append(`media_${i}`, blob, `demo-${i}.webp`);
        const m = start + Math.round(((f * 3 + i + 1) / 10) * (end - start));
        const songIdx = Math.floor((m - start) / 3.4);
        const shot = await shotFromUrl(M[mine[i]], "demo");
        items.push({
          kind: "photo", label: "Demo clip", time: `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`,
          song: { trackId: titles.length ? A.tracks[songIdx % titles.length].id : undefined, title: titles.length ? titles[songIdx % titles.length] : `Song ${songIdx + 1} of the set`, confidence: 0 },
          stats: shot.stats,
        });
      }
      form.append("meta", JSON.stringify({ festival: A.fest, artist: A.artist, setId: set.id, stage: L().stageName(set.stageId, A.fest), day: D().days.find((d: { id: string }) => d.id === set.day)?.long, fanName: fans[f].name, fanHandle: fans[f].handle || undefined, demo: true, items }));
      await api.sendClips(form);
    }
    await load();
    toast("Added demo clips (marked DEMO)");
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't add demo clips");
  } finally {
    A.busy = "";
    shell();
  }
}

/* ───────────── auto-cuts ───────────── */
const CUTS: { id: CutId; name: string; line: string }[] = [
  { id: "best", name: "Best moment", line: "The clips with the most energy, the biggest on the drop" },
  { id: "singalong", name: "Sing-along", line: "Where the crowd gets loudest: the chorus, sung back" },
  { id: "frontrow", name: "Front row", line: "The closest, sharpest angles on the stage" },
  { id: "drop", name: "The drop", line: "The second before, and the second after" },
  { id: "multiangle", name: "Multi-angle", line: "One moment, every fan's angle, lined up by sound" },
  { id: "challenge", name: "Challenge cut", line: "The entries to your song challenge" },
];

function pool() {
  return A.clips.filter((c) => c.status !== "rejected" && c.review?.privacy !== true && c.review?.usable !== false);
}
function clipsFor(id: CutId): Clip[] {
  const p = pool().sort((a, b) => Number(b.status === "featured" || b.status === "approved") - Number(a.status === "featured" || a.status === "approved"));
  const by = (k: keyof Review) => [...p].sort((a, b) => ((b.review?.[k] as number) ?? 0.4) - ((a.review?.[k] as number) ?? 0.4));
  if (id === "best") return by("energy").slice(0, 6);
  if (id === "singalong") return by("singalong").slice(0, 6);
  if (id === "frontrow") return by("frontRow").slice(0, 6);
  if (id === "drop") return by("dropMoment").slice(0, 5);
  if (id === "challenge") {
    const ch = A.challenges[0];
    return ch ? p.filter((c) => c.challengeId === ch.id).slice(0, 8) : [];
  }
  // multi-angle: the videos of one song (lined up by their sound); without two videos, the photos of one song
  const vids = new Map<string, Clip[]>();
  for (const c of p) if (c.kind === "video") vids.set(c.song?.title ?? c.setId ?? "?", [...(vids.get(c.song?.title ?? c.setId ?? "?") ?? []), c]);
  const vg = [...vids.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  if (vg.length >= 2) return vg.slice(0, 8);
  const groups = new Map<string, Clip[]>();
  for (const c of p) groups.set(c.song?.title ?? c.setId ?? "?", [...(groups.get(c.song?.title ?? c.setId ?? "?") ?? []), c]);
  const g = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  return g.length >= 2 ? g.slice(0, 8) : [];
}

function cutsHTML() {
  const segOf = (cut: CutId, kind: string, opts: { id: string; name: string }[], v: string) =>
    `<div class="seg ad-seg-sm">${opts.map((o) => `<button type="button" class="seg__opt${o.id === v ? " is-on" : ""}" data-ad="${kind}" data-cut="${cut}" data-v="${o.id}">${esc(o.name)}</button>`).join("")}</div>`;
  const tpls = TEMPLATES.filter((t) => t.side !== "fan" && t.fest.includes(A.fest));
  return (
    `<div class="ad-bar">` +
    `<label class="ad-inline"><span>Look</span><select data-ad="template">${tpls.map((t) => `<option value="${t.id}"${t.id === A.template ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` +
    `<label class="ad-check"><input type="checkbox" data-ad="blur"${A.blur ? " checked" : ""}><span>Blur bystanders' faces</span></label>` +
    `<p class="fineprint">${A.tracks.length ? `Cut on your official audio (${A.tracks.length} track${A.tracks.length === 1 ? "" : "s"} in the catalogue)` : "No official audio yet: cuts use the demo beat. Add your track in Catalogue."} · only approved, featured and new clips with no privacy flag are used</p>` +
    `</div>` +
    `<div class="ad-cuts">` +
    CUTS.map((c) => {
      const clips = clipsFor(c.id);
      const cfg = cfgOf(c.id);
      return (
        `<article class="card ad-cut" data-cut="${c.id}">` +
        `<div class="ad-cut__head"><h3 class="ad-cut__name">${c.name}</h3><span class="ad-dim">${clips.length} clip${clips.length === 1 ? "" : "s"}</span></div><p class="ad-cut__line">${c.line}</p>` +
        (clips.length < (c.id === "multiangle" ? 2 : 1)
          ? `<p class="note">${icon("info")}<span>${c.id === "challenge" ? (A.challenges.length ? "No entries yet." : "Start a challenge to collect entries.") : c.id === "multiangle" ? "Needs two or more clips of the same song." : "No clips yet."}</span></p>`
          : `<div class="ad-cut__player"><canvas></canvas><button type="button" class="ad-play" data-ad="play" data-cut="${c.id}">${icon("play")}</button><span class="ad-cut__status" data-status="${c.id}">Building…</span></div>` +
            segOf(c.id, "variant", VARIANTS.map((v) => ({ id: v.id, name: v.name })), cfg.variant) +
            (A.template === "artist" ? `<div class="ad-formats">${FORMATS.map((f) => `<button type="button" class="ad-chip${f.id === cfg.format ? " is-on" : ""}" data-ad="format" data-cut="${c.id}" data-v="${f.id}" title="${esc(f.line)}">${esc(f.name)}</button>`).join("")}</div>` : "") +
            segOf(c.id, "length", [{ id: "15", name: "15 s" }, { id: "30", name: "30 s" }, { id: "60", name: "60 s" }], String(cfg.lengthS)) +
            `<div class="ad-cut__actions"><button type="button" class="btn btn--secondary btn--sm" data-ad="export" data-cut="${c.id}">${icon("download")}<span>Export MP4</span></button><button type="button" class="btn btn--primary btn--sm" data-ad="post" data-cut="${c.id}">${icon("send")}<span>Post…</span></button></div>`) +
        `</article>`
      );
    }).join("") +
    `</div>`
  );
}

async function detectFaces(shot: Shot): Promise<FaceBox[]> {
  if (A.faces.has(shot.id)) return A.faces.get(shot.id)!;
  const FD = win.FaceDetector;
  if (!FD) return [];
  try {
    const det = new FD({ fastMode: true, maxDetectedFaces: 20 });
    const w = shot.kind === "video" ? (shot.el as HTMLVideoElement).videoWidth : shot.w, hgt = shot.kind === "video" ? (shot.el as HTMLVideoElement).videoHeight : shot.h;
    const found = (await det.detect(shot.el)) as { boundingBox: DOMRectReadOnly }[];
    const boxes = found.map((f) => ({ x: f.boundingBox.x / w, y: f.boundingBox.y / hgt, w: f.boundingBox.width / w, h: f.boundingBox.height / hgt }));
    A.faces.set(shot.id, boxes);
    return boxes;
  } catch {
    return [];
  }
}

let buildToken = 0;
async function buildCuts() {
  const token = ++buildToken;
  await fontsReady();
  for (const c of CUTS) {
    if (token !== buildToken) return;
    await buildCut(c.id).catch((e) => console.warn("cut", c.id, e));
  }
}

async function buildCut(id: CutId) {
  const card = document.querySelector<HTMLElement>(`.ad-cut[data-cut="${id}"]`);
  const cv = card?.querySelector<HTMLCanvasElement>(".ad-cut__player canvas");
  const status = card?.querySelector<HTMLElement>(`[data-status="${id}"]`);
  if (!card || !cv) return;
  A.live.get(id)?.player.stop();
  const clips = clipsFor(id);
  const cfg = cfgOf(id);
  const shots = new Map<string, Shot>();
  for (const c of clips) {
    const sh = await shotOf(c);
    if (sh) shots.set(c.id, sh);
  }
  if (!shots.size) {
    if (status) status.textContent = "Couldn't load these clips";
    return;
  }
  // the song: the catalogue track most of these clips are from
  const votes = new Map<string, number>();
  for (const c of clips) if (c.song?.trackId) votes.set(c.song.trackId, (votes.get(c.song.trackId) ?? 0) + 1);
  const track = A.tracks.find((t) => t.id === [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]) ?? A.tracks[0];
  const info = track ? await infoOf(track) : null;
  const beat = 60 / (info?.bpm || (A.fest === "bp" ? 140 : 124));

  // video in-points: the crowd's loudest moment, or, for the multi-angle cut, one shared timeline lined up by sound
  const startS = new Map<string, number>();
  let synced: { ref: Clip; T: number } | null = null;
  const videos = clips.filter((c) => c.kind === "video");
  for (const c of videos) {
    const s = await soundOf(c).catch(() => null);
    if (s) startS.set(c.id, Math.max(0, s.peak.start - 1));
  }
  const variant = cfg.variant === "lyric" && !track?.lrc ? "build-up" : cfg.variant;
  const { edit } = editFromClips(clips, new Map([...shots.entries()]), variant, startS);
  // editFromClips keys cuts by shot id; the reel needs shots by those ids
  const byShot = new Map([...shots.values()].map((s) => [s.id, s]));
  let fitted = fitLength(edit, cfg.lengthS, beat);
  if (id === "multiangle" && videos.length >= 2) {
    const ref = videos[0];
    const refEnv = A.envs.get(ref.id);
    const lags = new Map<string, number>();
    for (const c of videos) {
      const e = A.envs.get(c.id);
      lags.set(c.id, c === ref || !e || !refEnv ? 0 : align(refEnv, e).lag);
    }
    const T = Math.max(0, (A.peaks.get(ref.id)?.start ?? 2) - 3);
    synced = { ref, T };
    // cycle the angles every 2 beats along one continuous timeline
    const angles = videos.map((c) => shots.get(c.id)!).filter(Boolean);
    const seq = [];
    let tau = 0;
    const total = cfg.lengthS - 8 * beat;
    for (let k = 0; tau < total && k < 64; k++) {
      const sh = angles[k % angles.length];
      const clip = videos[k % videos.length];
      const role = k === 0 ? "intro" : Math.abs(tau - total * 0.4) < beat * 2 ? "drop" : "peak";
      const beats = k === 0 ? 4 : 2;
      seq.push({ id: sh.id, caption: "", role, beats, effect: role === "drop" ? "flash" : "punch-in", focusX: sh.stats.focusX, focusY: sh.stats.focusY, startS: Math.max(0, T + tau - (lags.get(clip.id) ?? 0)) } as const);
      tau += beats * beat;
    }
    fitted = { ...fitted, sequence: seq as unknown as typeof fitted.sequence };
  }
  const fans = [...new Set(clips.map((c) => c.fanHandle).filter(Boolean) as string[])];
  const blur = A.blur ? new Map(await Promise.all([...byShot.values()].map(async (s) => [s.id, await detectFaces(s)] as const))) : undefined;
  const tpl = TEMPLATES.find((t) => t.id === A.template) ?? TEMPLATES.find((t) => t.id === "artist")!;
  const day = L().storyDay();
  const reel = new Reel(cv, byShot, fitted, tpl, {
    fest: A.fest, dayLabel: `${day.long} · Costinești`, dateStamp: `${String(day.num).padStart(2, "0")}.07.2026`, verified: true, maxLen: cfg.lengthS + 1, blur,
    artist: {
      name: A.artist, song: track?.title, released: track ? track.released : undefined, releaseDate: track?.releaseDate, linkLabel: track?.released === false ? "Pre-save" : "Stream it",
      color: track?.color, fans, format: cfg.format, lyrics: track?.lrc ? parseLrc(track.lrc) : undefined, stage: clips[0]?.stage, bpm: info?.bpm,
    },
  });
  if (info) {
    const ref = synced?.ref;
    const syncedOffset = ref?.song?.offsetS != null && (ref.song.confidence ?? 0) > 0 ? ref.song.offsetS + (synced?.T ?? 0) : null;
    reel.song = { buffer: info.buffer, offset: syncedOffset ?? Math.max(0, info.hookStart - reel.dropAt) };
  }
  const player = new Player(reel, cv);
  const live: Live = { reel, player, cv, clips, trackId: track?.id, playing: false };
  player.onEnd = () => {
    live.playing = false;
    paintCut(id);
  };
  A.live.set(id, live);
  if (import.meta.env.DEV) win.__cuts = A.live;
  reel.draw(Math.min(reel.dropAt + beat * 1.5, reel.total - 0.1));
  if (A.blur && !win.FaceDetector) toast("Face blur needs a browser with face detection (Chrome's Shape Detection API). Not applied.");
  paintCut(id);
}

function paintCut(id: CutId) {
  const live = A.live.get(id);
  const card = document.querySelector<HTMLElement>(`.ad-cut[data-cut="${id}"]`);
  if (!live || !card) return;
  const st = card.querySelector<HTMLElement>(`[data-status="${id}"]`);
  const r = live.reel;
  if (st) st.textContent = live.exporting != null ? `Rendering 1080 × 1920 · ${live.exporting}%` : `${Math.round(r.total)} s · ${r.segs.length} shots · ${r.song ? "official audio" : "demo beat"}${live.file ? " · exported" : ""}`;
  const play = card.querySelector<HTMLElement>(".ad-play");
  play?.classList.toggle("is-playing", live.playing || live.exporting != null);
}

function stopAll() {
  for (const l of A.live.values()) {
    l.player.stop();
    l.playing = false;
  }
}

async function exportCut(id: CutId): Promise<File | null> {
  const live = A.live.get(id);
  if (!live || live.exporting != null) return null;
  stopAll();
  live.exporting = 0;
  live.player.onTime = (t, total) => {
    const p = Math.round((t / total) * 100);
    if (p !== live.exporting) {
      live.exporting = p;
      paintCut(id);
    }
  };
  try {
    live.file = await live.player.record();
    return live.file;
  } catch (e) {
    toast(e instanceof Error ? e.message : "Export failed");
    return null;
  } finally {
    live.exporting = undefined;
    live.player.onTime = undefined;
    paintCut(id);
  }
}

function download(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
}

/* ───────────── posting ───────────── */
const modal = { cut: null as CutId | null, platform: "tiktok" as "tiktok" | "instagram", variants: [] as CopyVariant[], pick: "", caption: "", collab: new Set<string>(), step: "edit" as "edit" | "posting" | "done", result: null as Post | null, source: "" };

function bestSoFar() {
  if (A.posts.length < 2) return undefined;
  const avg = (key: (p: Post) => string) => {
    const m = new Map<string, number[]>();
    for (const p of A.posts) m.set(key(p), [...(m.get(key(p)) ?? []), p.metrics.views]);
    return [...m.entries()].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length] as const).sort((a, b) => b[1] - a[1])[0];
  };
  return `${avg((p) => p.cut)[0]} cuts, ${avg((p) => p.variant)[0]} openings, ${avg((p) => String(p.lengthS))[0]}-second versions (simulated numbers)`;
}

async function openPost(id: CutId) {
  const live = A.live.get(id);
  if (!live) return;
  const track = A.tracks.find((t) => t.id === live.trackId);
  const fans = [...new Set(live.clips.map((c) => c.fanHandle).filter(Boolean) as string[])];
  Object.assign(modal, { cut: id, platform: "tiktok", variants: [], pick: "", caption: "", collab: new Set(fans), step: "edit", result: null, source: "" });
  renderModal();
  const cfg = cfgOf(id);
  try {
    if (!A.ai) throw new Error("off");
    const r = await api.copy({ artist: A.artist, festival: A.fest, song: track?.title, released: track?.released, releaseDate: track?.releaseDate, linkUrl: track?.linkUrl, cut: id, format: cfg.format, lengthS: cfg.lengthS, fans, performedBest: bestSoFar() });
    modal.variants = r.variants;
    modal.source = "Written by Claude";
  } catch {
    modal.variants = localCopy({ artist: A.artist, fest: A.fest, song: track?.title, released: track?.released, releaseDate: track?.releaseDate, fans, cut: id });
    modal.source = "Written on the device (Claude is off)";
  }
  const first = modal.variants.find((v) => v.platform === modal.platform) ?? modal.variants[0];
  if (first) pickVariant(first.id);
  renderModal();
}

function pickVariant(vid: string) {
  const v = modal.variants.find((x) => x.id === vid && x.platform === modal.platform) ?? modal.variants.find((x) => x.id === vid);
  if (!v) return;
  modal.pick = v.id;
  modal.caption = `${v.caption}\n\n${v.hashtags.map((t) => "#" + t.replace(/^#/, "")).join(" ")}`;
}

function renderModal() {
  const m = document.getElementById("ad-modal");
  if (!m) return;
  if (!modal.cut) {
    m.innerHTML = "";
    return;
  }
  const live = A.live.get(modal.cut);
  const conn = A.conns?.[modal.platform];
  const fans = [...new Set(live?.clips.map((c) => c.fanHandle).filter(Boolean) as string[])];
  const body =
    modal.step === "done" && modal.result
      ? `<p class="note note--ok">${icon("check")}<span>Recorded the ${modal.platform === "tiktok" ? "TikTok" : "Instagram"} post. ${esc(modal.result.note)}</span></p>` +
        `<div class="ad-modal__actions">${live?.file ? `<button type="button" class="btn btn--secondary" data-ad="dl-post">${icon("download")}<span>Download the MP4</span></button>` : ""}<button type="button" class="btn btn--primary" data-ad="to-results">${icon("trophy")}<span>See results</span></button></div>`
      : `<div class="seg">${(["tiktok", "instagram"] as const).map((p) => `<button type="button" class="seg__opt${p === modal.platform ? " is-on" : ""}" data-ad="platform" data-v="${p}">${p === "tiktok" ? "TikTok" : "Instagram Reels"}</button>`).join("")}</div>` +
        (modal.variants.length
          ? `<p class="fineprint">${esc(modal.source)}</p><div class="ad-variants">${modal.variants
              .filter((v) => v.platform === modal.platform)
              .map((v) => `<button type="button" class="ad-variant${v.id === modal.pick ? " is-on" : ""}" data-ad="copy" data-v="${esc(v.id)}"><b>${esc(v.hookLine)}</b><span>${esc(v.caption)}</span></button>`)
              .join("")}</div>`
          : `<p class="note">${icon("spark")}<span>Writing the caption…</span></p>`) +
        `<label class="ad-field"><span>Caption</span><textarea rows="5" data-ad="caption">${esc(modal.caption)}</textarea></label>` +
        (fans.length
          ? `<div class="ad-field"><span>${modal.platform === "instagram" ? "Invite as collaborators (they co-own the post)" : "Credit in the caption"}</span><div class="ad-formats">${fans.map((f) => `<button type="button" class="ad-chip${modal.collab.has(f) ? " is-on" : ""}" data-ad="collab" data-v="${esc(f)}">@${esc(f)}</button>`).join("")}</div></div>`
          : `<p class="fineprint">No fan gave a handle: the caption thanks the crowd.</p>`) +
        `<p class="note">${icon("info")}<span>${conn?.connected ? "Connected." : `Not connected: ${esc(conn?.needs ?? "")}. The post is recorded with simulated numbers, and you get the MP4 to upload yourself.`}</span></p>` +
        `<div class="ad-modal__actions"><button type="button" class="btn btn--secondary" data-ad="close">${icon("x")}<span>Cancel</span></button><button type="button" class="btn btn--primary" data-ad="do-post"${modal.step === "posting" || !modal.caption ? " disabled" : ""}>${icon("send")}<span>${modal.step === "posting" ? `Rendering ${live?.exporting ?? 0}%…` : live?.file ? "Post" : "Render & post"}</span></button></div>`;
  m.innerHTML = `<div class="ad-scrim" data-ad="close"></div><div class="card ad-modal" role="dialog" aria-modal="true"><h2 class="ad-modal__title">${icon("send")}Post the ${CUTS.find((c) => c.id === modal.cut)?.name.toLowerCase()} cut</h2>${body}</div>`;
}

async function doPost() {
  if (!modal.cut || modal.step === "posting") return;
  const id = modal.cut;
  const live = A.live.get(id);
  if (!live) return;
  modal.step = "posting";
  renderModal();
  const tick = setInterval(renderModal, 400);
  const file = live.file ?? (await exportCut(id));
  clearInterval(tick);
  if (!file) {
    modal.step = "edit";
    renderModal();
    return;
  }
  const cfg = cfgOf(id);
  const form = new FormData();
  form.append("video", file, file.name);
  form.append(
    "meta",
    JSON.stringify({
      artist: A.artist, platform: modal.platform, caption: modal.caption, clipIds: live.clips.map((c) => c.id), cut: id, variant: cfg.variant, lengthS: Math.round(live.reel.total),
      collab: [...modal.collab], trackId: live.trackId,
    }),
  );
  try {
    const r = await api.post(form);
    modal.result = r.post;
    modal.step = "done";
    A.posts = [r.post, ...A.posts];
    for (const c of live.clips) c.status = "featured";
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't post");
    modal.step = "edit";
  }
  renderModal();
}

/* ───────────── catalogue ───────────── */
function catalogHTML() {
  return (
    `<div class="ad-two">` +
    `<section class="card ad-form"><h2 class="ad-h">${icon("music")}Add a track</h2>` +
    `<p class="fineprint">The official master and its timed lyrics. Fans' stories and your cuts use it, cut so the hook lands on the drop.</p>` +
    `<form data-ad="add-track">` +
    `<label class="ad-field"><span>Title</span><input name="title" required maxlength="120"></label>` +
    `<label class="ad-field"><span>Audio (mp3, m4a, wav)</span><input name="audio" type="file" accept="audio/*" required></label>` +
    `<div class="ad-row2"><label class="ad-check"><input type="checkbox" name="unreleased"><span>Unreleased (teaser)</span></label><label class="ad-field"><span>Release date</span><input name="releaseDate" placeholder="Friday 17 July"></label></div>` +
    `<div class="ad-row2"><label class="ad-field"><span>Stream / pre-save link</span><input name="linkUrl" type="url" placeholder="https://…"></label><label class="ad-field"><span>Accent colour</span><input name="color" type="color" value="${A.fest === "bp" ? "#00ff00" : "#ffa0d1"}"></label></div>` +
    `<label class="ad-field"><span>Timed lyrics (LRC, optional)</span><textarea name="lrc" rows="5" placeholder="[00:12.40] First line&#10;[00:15.10] Second line"></textarea></label>` +
    `<div class="ad-modal__actions"><button type="button" class="btn btn--secondary btn--sm" data-ad="demo-track">${icon("wand")}<span>Make a demo track</span></button><button type="submit" class="btn btn--primary btn--sm">${icon("plus")}<span>Add track</span></button></div>` +
    `</form></section>` +
    `<section class="ad-list"><h2 class="ad-h">${icon("list")}${esc(A.artist)}'s catalogue</h2>` +
    (A.tracks.length
      ? A.tracks
          .map((t) => {
            const i = A.infos.get(t.id);
            return (
              `<article class="card ad-track">` +
              `<div class="ad-track__head"><span class="ad-swatch" style="background:${esc(t.color || "#888")}"></span><h3>${esc(t.title)}</h3>${t.demo ? `<span class="ad-pill ad-pill--demo">DEMO</span>` : ""}${t.released ? `<span class="ad-pill">Out now</span>` : `<span class="ad-pill ad-pill--warn">Out ${esc(t.releaseDate || "soon")}</span>`}</div>` +
              `<p class="ad-dim">${i ? `${Math.round(i.bpm)} BPM · hook at ${mmss(i.hookStart)} · ${mmss(i.duration)} long` : "Analysing…"}${t.lrc ? ` · ${parseLrc(t.lrc).length} timed lyric lines` : " · no lyrics"}${t.linkUrl ? ` · ${esc(t.linkUrl)}` : ""}</p>` +
              `<audio controls preload="none" src="${trackUrl(t)}" data-track="${t.id}"></audio>` +
              `<div class="ad-clip__actions"><button type="button" class="ad-mini" data-ad="hook" data-id="${t.id}">${icon("play")}<span>Play the hook</span></button><button type="button" class="ad-mini" data-ad="del-track" data-id="${t.id}">${icon("x")}<span>Remove</span></button></div>` +
              `</article>`
            );
          })
          .join("")
      : `<div class="empty"><h2 class="empty__title">No tracks yet</h2><p class="empty__line">Add the official master to cut fans' clips on your song.</p></div>`) +
    `</section></div>`
  );
}

async function analyseCatalog() {
  for (const t of A.tracks) {
    if (A.infos.has(t.id)) continue;
    await infoOf(t);
    if (A.tab === "catalog") document.getElementById("ad-main")!.innerHTML = catalogHTML();
  }
}

async function addTrack(form: HTMLFormElement) {
  const fd = new FormData(form);
  const audio = fd.get("audio");
  if (!(audio instanceof File) || !audio.size) return toast("Choose the audio file");
  const out = new FormData();
  out.append("audio", audio, audio.name);
  out.append(
    "meta",
    JSON.stringify({
      artist: A.artist, title: String(fd.get("title") || audio.name), released: !fd.get("unreleased"), releaseDate: String(fd.get("releaseDate") || "") || undefined,
      linkUrl: String(fd.get("linkUrl") || "") || undefined, color: String(fd.get("color") || "") || undefined, lrc: String(fd.get("lrc") || "") || undefined,
    }),
  );
  try {
    await api.addTrack(out);
    A.tracks = (await api.catalog(A.artist)).tracks;
    toast("Track added");
    shell();
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't add it");
  }
}

async function addDemoTrack() {
  toast("Rendering a demo track…");
  const blob = await demoTrack(A.fest === "bp" ? "trap" : "house", 64);
  const bpm = A.fest === "bp" ? 140 : 124, bar = (4 * 60) / bpm;
  // demo lines every two bars from bar 12 to the end, so they run under the hook
  const words = ["Demo lyric, line one", "Demo lyric, line two", "Everybody sing the demo hook", "Hands up for the demo hook", "Demo hook, one more time", "Louder for the demo hook", "Demo lyric, line seven", "Demo lyric, line eight", "Demo lyric, line nine", "Demo lyric, last line"];
  const lrc = words.map((l, i) => {
    const t = bar * 12 + i * bar * 2;
    return `[${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}] ${l}`;
  }).join("\n");
  const out = new FormData();
  out.append("audio", blob, "demo-track.wav");
  out.append("meta", JSON.stringify({ artist: A.artist, title: "Demo track (demo beat)", released: true, demo: true, color: A.fest === "bp" ? "#00FF00" : "#FFA0D1", lrc }));
  await api.addTrack(out);
  A.tracks = (await api.catalog(A.artist)).tracks;
  toast("Demo track added (marked DEMO): replace it with the official master");
  shell();
}

/* ───────────── challenges ───────────── */
function challengesHTML() {
  const sets = (D().sets as { id: string; artist: string; stageId: string; day: string; time: string }[]).filter((s) => s.artist === A.artist);
  return (
    `<div class="ad-two">` +
    `<section class="card ad-form"><h2 class="ad-h">${icon("trophy")}Start a song challenge</h2>` +
    `<p class="fineprint">It shows up in every fan's Story pane during the festival. Entries come to your inbox, tagged; the best get featured.</p>` +
    `<form data-ad="add-challenge">` +
    `<label class="ad-field"><span>Song</span><select name="trackId"><option value="">Any song of the set</option>${A.tracks.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join("")}</select></label>` +
    `<label class="ad-field"><span>Set</span><select name="setId">${sets.map((s) => `<option value="${s.id}">${esc(L().stageName(s.stageId, A.fest))} · ${esc(D().days.find((d: { id: string }) => d.id === s.day)?.long)} · ${s.time}</option>`).join("")}</select></label>` +
    `<label class="ad-field"><span>The ask</span><input name="prompt" required maxlength="160" value="Film the chorus${A.tracks[0] ? ` of ${esc(A.tracks[0].title)}` : ""} and sing it back"></label>` +
    `<label class="ad-field"><span>What the best entries get</span><input name="prize" maxlength="120" value="Meet ${esc(A.artist)} backstage, and get featured"></label>` +
    `<label class="ad-field"><span>Runs for</span><select name="hours"><option value="24">24 hours</option><option value="72">3 days</option><option value="120">The whole festival</option></select></label>` +
    `<div class="ad-modal__actions"><button type="submit" class="btn btn--primary btn--sm">${icon("plus")}<span>Start it</span></button></div>` +
    `</form></section>` +
    `<section class="ad-list"><h2 class="ad-h">${icon("list")}Live challenges</h2>` +
    (A.challenges.length
      ? A.challenges
          .map(
            (c) =>
              `<article class="card ad-track"><div class="ad-track__head"><h3>${esc(c.prompt)}</h3><span class="ad-pill">${c.entries ?? 0} entries</span></div>` +
              `<p class="ad-dim">${esc(c.songTitle ?? "Any song")} · ${esc(c.prize ?? "")}${c.endsAt ? ` · ends ${new Date(c.endsAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</p>` +
              (c.board?.length ? `<ol class="ad-board">${c.board.map((b) => `<li><span>@${esc(b.fan)}</span><b>${b.clips} clip${b.clips === 1 ? "" : "s"}${b.featured ? ` · ${b.featured} featured` : ""}</b></li>`).join("")}</ol>` : `<p class="fineprint">No entries yet.</p>`) +
              `<div class="ad-clip__actions"><button type="button" class="ad-mini" data-ad="to-cuts">${icon("film")}<span>Make the challenge cut</span></button><button type="button" class="ad-mini" data-ad="del-challenge" data-id="${c.id}">${icon("x")}<span>End it</span></button></div></article>`,
          )
          .join("")
      : `<div class="empty"><h2 class="empty__title">No challenge running</h2><p class="empty__line">Ask the crowd to film your hook tonight.</p></div>`) +
    `</section></div>`
  );
}

async function addChallenge(form: HTMLFormElement) {
  const fd = new FormData(form);
  const t = A.tracks.find((x) => x.id === fd.get("trackId"));
  try {
    await api.addChallenge({
      festival: A.fest, artist: A.artist, setId: String(fd.get("setId") || "") || undefined, trackId: t?.id, songTitle: t?.title, prompt: String(fd.get("prompt")),
      prize: String(fd.get("prize") || "") || undefined, endsAt: Date.now() + Number(fd.get("hours") || 24) * 3_600_000,
    });
    A.challenges = (await api.challenges(A.fest)).challenges.filter((c) => c.artist === A.artist);
    toast("Challenge started: fans see it in their Story pane");
    shell();
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't start it");
  }
}

/* ───────────── results ───────────── */
function resultsHTML() {
  if (!A.posts.length) return `<div class="empty ad-empty"><span class="empty__icon">${icon("trophy")}</span><h2 class="empty__title">Nothing posted yet</h2><p class="empty__line">Post a cut from Auto-cuts and its numbers show up here.</p></div>`;
  const sum = (k: keyof Post["metrics"]) => A.posts.reduce((a, p) => a + Number(p.metrics[k]), 0);
  const group = (key: (p: Post) => string) => {
    const m = new Map<string, number[]>();
    for (const p of A.posts) m.set(key(p), [...(m.get(key(p)) ?? []), p.metrics.views]);
    return [...m.entries()].map(([k, v]) => ({ k, avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length })).sort((a, b) => b.avg - a.avg);
  };
  const cut = group((p) => p.cut), variant = group((p) => p.variant), len = group((p) => String(p.lengthS <= 16 ? 15 : p.lengthS <= 31 ? 30 : 60));
  const best = { cut: cut[0]?.k, variant: variant[0]?.k, len: len[0]?.k };
  return (
    `<p class="note">${icon("info")}<span>Simulated numbers: TikTok and Instagram aren't connected, so these come from a fixed model of a post's age, cut and length, not from the platforms. Connect them and the real numbers replace these.</span></p>` +
    `<div class="ad-kpis">${[["Views", sum("views")], ["Likes", sum("likes")], ["Shares", sum("shares")], ["Sound uses", sum("soundUses")], ["Streams lift", sum("streamsLift")]].map(([l, v]) => `<div class="card ad-kpi"><span>${l}</span><b>${num(Number(v))}</b><i>simulated</i></div>`).join("")}</div>` +
    `<section class="card ad-insight"><h2 class="ad-h">${icon("spark")}What works (so far)</h2><p>${esc(CUTS.find((c) => c.id === best.cut)?.name ?? best.cut)} cuts lead, ${esc(VARIANTS.find((v) => v.id === best.variant)?.name ?? best.variant)} openings beat the others, and the ${esc(best.len)}-second versions hold best.</p>` +
    `<button type="button" class="btn btn--primary btn--sm" data-ad="apply-best" data-variant="${esc(best.variant)}" data-len="${esc(best.len)}">${icon("check")}<span>Use this for new cuts</span></button></section>` +
    `<div class="ad-posts">${A.posts
      .map(
        (p) =>
          `<article class="card ad-post">${postUrl(p) ? `<video src="${postUrl(p)}" muted playsinline preload="metadata" data-ad="hover-play"></video>` : ""}` +
          `<div class="ad-post__body"><p class="ad-clip__fan">${icon(p.platform)}<span>${p.platform === "tiktok" ? "TikTok" : "Instagram"}</span><span class="ad-dim">· ${esc(CUTS.find((c) => c.id === p.cut)?.name ?? p.cut)} · ${esc(p.variant)} · ${p.lengthS} s · ${new Date(p.createdAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span><span class="ad-pill ad-pill--demo">SIMULATED</span></p>` +
          `<p class="ad-post__caption">${esc(p.caption)}</p>${p.collab?.length ? `<p class="ad-dim">Collab: ${p.collab.map((c) => "@" + esc(c)).join(" ")}</p>` : ""}` +
          `<div class="ad-scores"><span>Views <b>${num(p.metrics.views)}</b></span><span>Likes <b>${num(p.metrics.likes)}</b></span><span>Shares <b>${num(p.metrics.shares)}</b></span><span>Sound uses <b>${num(p.metrics.soundUses)}</b></span><span>Streams <b>+${num(p.metrics.streamsLift)}</b></span><span>Watched to the end <b>${pct(p.metrics.completion)}%</b></span></div>` +
          `<p class="fineprint">${esc(p.note)}</p></div></article>`,
      )
      .join("")}</div>`
  );
}

/* ───────────── events ───────────── */
root.addEventListener("click", async (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ad]");
  if (!el || el.tagName === "SELECT" || (el.tagName === "INPUT" && (el as HTMLInputElement).type !== "button") || el.tagName === "FORM" || el.tagName === "TEXTAREA") return;
  const what = el.dataset.ad, v = el.dataset.v ?? "", cut = el.dataset.cut as CutId | undefined;
  if (what === "tab") {
    A.tab = v as Tab;
    history.replaceState(null, "", `?fest=${A.fest}&artist=${encodeURIComponent(A.artist)}&tab=${A.tab}`);
    shell();
  } else if (what === "fest") {
    A.fest = v as Fest;
    A.artist = "";
    A.live.clear();
    A.cfg.clear();
    await load();
    shell();
  } else if (what === "filter") {
    A.filter = v as typeof A.filter;
    renderTab();
  } else if (what === "status") {
    const id = el.dataset.id!;
    const c = A.clips.find((x) => x.id === id);
    if (!c) return;
    const next = c.status === v ? "new" : (v as Clip["status"]);
    await api.setStatus(id, next).catch(() => {});
    c.status = next;
    renderTab();
  } else if (what === "rank") void rank();
  else if (what === "demo-clips") void demoClips();
  else if (what === "variant" || what === "length" || what === "format") {
    if (!cut) return;
    const cfg = cfgOf(cut);
    if (what === "variant") cfg.variant = v as Variant;
    else if (what === "length") cfg.lengthS = Number(v) as 15 | 30 | 60;
    else cfg.format = v as Format;
    el.parentElement?.querySelectorAll(".is-on").forEach((x) => x.classList.remove("is-on"));
    el.classList.add("is-on");
    void buildCut(cut);
  } else if (what === "play" && cut) {
    const live = A.live.get(cut);
    if (!live || live.exporting != null) return;
    if (live.playing) {
      live.player.stop();
      live.playing = false;
    } else {
      stopAll();
      live.playing = true;
      void live.player.play();
    }
    paintCut(cut);
  } else if (what === "export" && cut) {
    const f = await exportCut(cut);
    if (f) download(f, `${A.artist}-${cut}.${f.name.split(".").pop()}`);
  } else if (what === "post" && cut) void openPost(cut);
  else if (what === "close") {
    modal.cut = null;
    renderModal();
  } else if (what === "platform") {
    modal.platform = v as "tiktok" | "instagram";
    const first = modal.variants.find((x) => x.platform === modal.platform);
    if (first) pickVariant(first.id);
    renderModal();
  } else if (what === "copy") {
    pickVariant(v);
    renderModal();
  } else if (what === "collab") {
    if (modal.collab.has(v)) modal.collab.delete(v);
    else modal.collab.add(v);
    renderModal();
  } else if (what === "do-post") void doPost();
  else if (what === "dl-post" && modal.cut) {
    const f = A.live.get(modal.cut)?.file;
    if (f) download(f, `${A.artist}-${modal.cut}.${f.name.split(".").pop()}`);
  } else if (what === "to-results") {
    modal.cut = null;
    renderModal();
    A.tab = "results";
    shell();
  } else if (what === "demo-track") void addDemoTrack();
  else if (what === "hook") {
    const t = A.tracks.find((x) => x.id === el.dataset.id);
    const i = t && (await infoOf(t));
    const audio = document.querySelector<HTMLAudioElement>(`audio[data-track="${el.dataset.id}"]`);
    if (audio && i) {
      audio.currentTime = i.hookStart;
      void audio.play();
    }
  } else if (what === "del-track") {
    await api.removeTrack(el.dataset.id!).catch(() => {});
    A.tracks = A.tracks.filter((x) => x.id !== el.dataset.id);
    shell();
  } else if (what === "del-challenge") {
    await api.removeChallenge(el.dataset.id!).catch(() => {});
    A.challenges = A.challenges.filter((x) => x.id !== el.dataset.id);
    shell();
  } else if (what === "to-cuts") {
    A.tab = "cuts";
    shell();
  } else if (what === "apply-best") {
    const p = { variant: el.dataset.variant as Variant, lengthS: Number(el.dataset.len) as 15 | 30 | 60 };
    localStorage.setItem("banda.artist.prefs", JSON.stringify({ ...prefs, ...p }));
    Object.assign(prefs, p);
    A.cfg.clear();
    toast("New cuts start with what worked best");
  }
});
root.addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement | HTMLSelectElement;
  if (el.dataset.ad === "artist") {
    A.artist = el.value;
    A.live.clear();
    A.cfg.clear();
    history.replaceState(null, "", `?fest=${A.fest}&artist=${encodeURIComponent(A.artist)}&tab=${A.tab}`);
    await load();
    shell();
  } else if (el.dataset.ad === "template") {
    A.template = el.value;
    renderTab();
  } else if (el.dataset.ad === "blur") {
    A.blur = (el as HTMLInputElement).checked;
    renderTab();
  }
});
root.addEventListener("input", (e) => {
  const el = e.target as HTMLTextAreaElement;
  if (el.dataset.ad === "caption") modal.caption = el.value;
});
root.addEventListener("submit", (e) => {
  const f = e.target as HTMLFormElement;
  e.preventDefault();
  if (f.dataset.ad === "add-track") void addTrack(f);
  else if (f.dataset.ad === "add-challenge") void addChallenge(f);
});
root.addEventListener("mouseover", (e) => {
  const v = (e.target as HTMLElement).closest<HTMLVideoElement>('video[data-ad="hover-play"]');
  if (v && v.paused) void v.play().catch(() => {});
});
root.addEventListener("mouseout", (e) => {
  const v = (e.target as HTMLElement).closest<HTMLVideoElement>('video[data-ad="hover-play"]');
  if (v) v.pause();
});

export async function startDashboard() {
  root.innerHTML = `<div class="banda-app ad" data-theme="dark" data-festival="${A.fest}"><p class="ad-loading">Loading the Artist Studio…</p></div>`;
  await load();
  shell();
}
