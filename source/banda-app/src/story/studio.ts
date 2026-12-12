/* The Story Studio inside the V8 mockup.
   The mockup engine paints Activities › Story and the story page with two empty hosts (#studio-pick, #studio-page, data-owned)
   and never touches what is inside them. This module renders into them with the mockup's own helpers (V6_VIEWS.h) and classes,
   so the Studio looks exactly like the rest of the app, and runs the real pipeline behind it:
   your photos and videos → measured on the phone → Claude (or the on-device director) cuts them → the brand reel engine → MP4 → share. */
import { shotFromFile, shotFromUrl, type Shot } from "./media";
import { direct, type Directed } from "./director";
import { Reel, TEMPLATES, FORMATS, brandReady, musicOf, type Template, type Format, type ArtistKit, type FanInfo } from "./renderer";
import { api, trackUrl, type Challenge, type Track } from "../artist/api";
import { analyse, decode, matchSong, trackInfo, type TrackInfo } from "../artist/audio";
import { hhmm, parseLine, songAt, tagAt, type Tag } from "../artist/tagging";
import { parseLrc } from "../artist/lyrics";
import { fitLength } from "../artist/cut";
import { BPM } from "./music";
import { Player } from "./player";

type Fest = "bp" | "nb";
type Banda = { state: any; act: (name: string, payload?: Record<string, unknown>) => boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Helpers = {
  esc: (s: unknown) => string;
  icon: (name: string, extra?: string) => string;
  fmt: (t: string, m: Record<string, unknown>) => string;
  btn: (o: Record<string, unknown>) => string;
  section: (title: string, inner: string, id?: string, aside?: string) => string;
  fineprint: (t: string, id?: string) => string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const win = window as any;
const B = (): Banda => win.BANDA;
const D = () => win.V6_DATA;
const L = () => win.V6_LOGIC;
const h = (): Helpers => win.V6_VIEWS.h;
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ───────────── session (survives repaints and leaving the page) ───────────── */
type Pick = { shot: Shot; galleryId?: string };
const S = {
  fest: "" as Fest | "",
  pool: [] as Pick[], // uploads first, then last night's camera roll (the mockup's gallery)
  selected: new Set<string>(),
  loadingDemo: null as Promise<void> | null,
  uploading: 0,
  template: null as Template | null,
  directed: null as Directed | null,
  dirty: true, // selection changed since the last cut
  making: false,
  makingStep: 0,
  file: null as File | null,
  exporting: null as number | null,
  reel: null as Reel | null,
  player: null as Player | null,
  playing: false,
  time: 0,
  // the artist side
  tags: new Map<string, Tag>(),
  songs: new Map<string, { trackId?: string; title: string; offsetS?: number; confidence?: number }>(),
  catalog: new Map<string, Track[]>(),
  infos: new Map<string, TrackInfo>(),
  song: null as null | { track: Track; info: TrackInfo },
  format: "pov" as Format,
  lengthS: 15 as 15 | 30 | 60,
  challenges: [] as Challenge[],
  challenge: null as Challenge | null,
  consent: false,
  handle: localStorage.getItem("banda.handle") ?? "",
  sending: false,
  tone: (localStorage.getItem("banda.tone") as "chill" | "hype" | "funny") || "chill",
  sound: "auto" as "auto" | "song" | "clips" | "none",
  frameFiles: [] as File[],
  sent: JSON.parse(localStorage.getItem("banda.sent") ?? "[]") as { submissionId: string; token: string; artist: string; at: number; statuses?: { id: string; status: string }[] }[],
};

const MAX = 16;
const MIN = () => (D()?.story?.minShots as number) || 2;
const fest = (): Fest => (B()?.state?.festival === "nb" ? "nb" : "bp");
/** The fan side only shows personal formats; the branded looks live in the Artist Studio. */
const templates = () => TEMPLATES.filter((t) => t.side === "fan" && t.fest.includes(fest()));
const selectedShots = () => S.pool.filter((p) => S.selected.has(p.shot.id)).map((p) => p.shot);

function meta() {
  const st = B().state;
  const day = L().storyDay();
  return { fest: fest(), crew: L().myCrew(st).name as string, dayLabel: `${day.long} · Costinești`, dateStamp: `${String(day.num).padStart(2, "0")}.07.2026` };
}

/* ───────────── whose set, which song ───────────── */
const FEST_DAYS: Record<string, string> = { "2026-07-08": "d1", "2026-07-09": "d2", "2026-07-10": "d3", "2026-07-11": "d4", "2026-07-12": "d5" };
function tagShot(p: Pick) {
  const st = B().state;
  const day = L().storyDay().id as string;
  let time: string | undefined, stage: string | undefined, dayId = day;
  if (p.galleryId) {
    const g = (D().story.gallery as { id: string; line: string }[]).find((x) => x.id === p.galleryId);
    ({ time, stage } = parseLine(g?.line));
  } else if (p.shot.takenMs) {
    const d = new Date(p.shot.takenMs);
    // a clip from a festival night (the small hours count as the night before) keeps its day; anything else is "last night"
    const night = new Date(p.shot.takenMs - (d.getHours() < 6 ? 86_400_000 : 0));
    dayId = FEST_DAYS[night.toISOString().slice(0, 10)] ?? day;
    time = hhmm(d);
  }
  const tag = time ? tagAt(fest(), dayId, time, stage, (st.going as string[]) ?? []) : null;
  if (tag) S.tags.set(p.shot.id, tag);
  else S.tags.delete(p.shot.id);
}

/** The artist most of the selected shots belong to. */
function mainArtist(): Tag | null {
  const count = new Map<string, { n: number; tag: Tag }>();
  for (const sh of selectedShots()) {
    const t = S.tags.get(sh.id);
    if (!t) continue;
    const e = count.get(t.set.artist) ?? { n: 0, tag: t };
    e.n++;
    count.set(t.set.artist, e);
  }
  return [...count.values()].sort((a, b) => b.n - a.n)[0]?.tag ?? null;
}

async function catalogFor(artist: string) {
  if (!S.catalog.has(artist)) S.catalog.set(artist, (await api.catalog(artist).catch(() => ({ tracks: [] as Track[] }))).tracks);
  return S.catalog.get(artist)!;
}
async function infoFor(t: Track) {
  if (!S.infos.has(t.id)) {
    const i = await trackInfo(t.id, trackUrl(t));
    if (i) S.infos.set(t.id, i);
  }
  return S.infos.get(t.id) ?? null;
}

/** The official song for this story: a video that matches a catalogue track by sound wins; otherwise the song that was playing at that minute. */
async function findSong() {
  S.song = null;
  S.songs.clear();
  const main = mainArtist();
  if (!main) return;
  const tracks = await catalogFor(main.set.artist);
  if (!tracks.length) {
    // no official audio yet: still say which song of the set it most likely was, from the minute it was taken
    for (const sh of selectedShots()) {
      const tag = S.tags.get(sh.id);
      if (tag) S.songs.set(sh.id, { title: songAt(tag.set, tag.minute, []).title, confidence: 0 });
    }
    return;
  }
  const infos = (await Promise.all(tracks.map(infoFor))).filter(Boolean) as TrackInfo[];
  let best: { track: Track; info: TrackInfo; score: number } | null = null;
  for (const sh of selectedShots()) {
    const tag = S.tags.get(sh.id);
    if (!tag || tag.set.artist !== main.set.artist) continue;
    if (sh.kind === "video" && sh.file) {
      const buf = await decode(sh.file);
      const m = buf ? matchSong(analyse(buf), infos) : null;
      if (m) {
        const track = tracks.find((t) => t.id === m.track.id)!;
        S.songs.set(sh.id, { trackId: track.id, title: track.title, offsetS: Math.round(m.offset * 10) / 10, confidence: Math.round(m.score * 100) / 100 });
        if (!best || m.score > best.score) best = { track, info: m.track, score: m.score };
        continue;
      }
    }
    const est = songAt(tag.set, tag.minute, tracks.map((t) => t.title));
    const track = tracks.find((t) => t.title === est.title);
    S.songs.set(sh.id, { trackId: track?.id, title: est.title, confidence: 0 });
  }
  if (!best) {
    const votes = new Map<string, number>();
    for (const v of S.songs.values()) if (v.trackId) votes.set(v.trackId, (votes.get(v.trackId) ?? 0) + 1);
    const id = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? tracks[0].id;
    const track = tracks.find((t) => t.id === id)!;
    const info = infos.find((i) => i.id === id);
    if (info) best = { track, info, score: 0 };
  }
  if (best) S.song = { track: best.track, info: best.info };
}

function kit(tag: Tag | null): ArtistKit | undefined {
  if (!tag) return undefined;
  const t = S.song?.track;
  const fans = S.handle ? [S.handle.replace(/^@/, "")] : [];
  return {
    name: tag.set.artist, song: t?.title, released: t ? t.released : undefined, releaseDate: t?.releaseDate, linkLabel: t?.released === false ? "Pre-save" : "Stream it",
    color: t?.color, fans, format: S.format, lyrics: t?.lrc ? parseLrc(t.lrc) : undefined, stage: tag.set.stage, bpm: S.song?.info.bpm,
  };
}

/* ───────────── the fan's own night ───────────── */
const NEXT = { bp: { date: "2027-07-07", name: "Beach, Please! 2027", place: "Beach, Please!" }, nb: { date: "2027-06-24", name: "NIBIRU 2027", place: "Stațiunea NIBIRU" } };
const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const atMin = (t: Tag) => t.set.startMin + t.minute;

function fanInfo(opener?: string): FanInfo {
  const st = B().state;
  const day = L().storyDay();
  const dayNo = (D().days as { id: string }[]).findIndex((d) => d.id === day.id) + 1;
  const crew = L().myCrew(st) as { name?: string; members?: { id: string; name: string }[] } | null;
  const members = (crew?.members ?? []).filter((m) => m.id !== "me").map((m) => m.name.toLowerCase());
  const times = new Map<string, string>(), artists = new Map<string, string>();
  const seen = new Map<string, { artist: string; time: string; stage: string; at: number }>();
  const mins: number[] = [];
  for (const sh of selectedShots()) {
    const t = S.tags.get(sh.id);
    if (!t) continue;
    times.set(sh.id, clock(atMin(t)));
    artists.set(sh.id, t.set.artist);
    mins.push(atMin(t));
    seen.set(t.set.id, { artist: t.set.artist, time: t.set.time, stage: t.set.stage, at: t.set.startMin });
  }
  // and the sets they planned that night (their wristband was there)
  for (const id of (st.going as string[]) ?? []) {
    const set = (D().sets as { id: string; day: string; artist: string; time: string; stageId: string }[]).find((x) => x.id === id && x.day === day.id);
    if (set && !seen.has(set.id)) seen.set(set.id, { artist: set.artist, time: set.time, stage: L().stageName(set.stageId, fest()), at: Number(set.time.slice(0, 2)) < 6 ? 1440 + Number(set.time.slice(0, 2)) * 60 : Number(set.time.slice(0, 2)) * 60 });
  }
  const sets = [...seen.values()].sort((a, b) => a.at - b.at).map(({ artist, time, stage }) => ({ artist, time, stage }));
  const hours = mins.length > 1 ? Math.max(1, Math.round((Math.max(...mins) - Math.min(...mins)) / 60 + 1)) : 4;
  const chats = ((st.chats as { kind?: string }[]) ?? []).length;
  const ro = fest() === "nb";
  const top = sets.slice(0, 2).map((x) => x.artist.toLowerCase());
  return {
    name: (L().me(st)?.name as string) ?? "me", crew: crew?.name?.toLowerCase(), members, day: Math.max(1, dayNo), dayName: day.long, place: NEXT[fest()].place,
    sets, stats: { sets: Math.max(1, sets.length), hours, friends: chats }, times, artists,
    song: S.song && (S.sound === "song" || S.sound === "auto") ? { title: S.song.track.title, artist: S.song.track.artist } : undefined,
    countdownDays: Math.max(1, Math.ceil((new Date(NEXT[fest()].date).getTime() - Date.now()) / 86_400_000)), nextName: NEXT[fest()].name,
    poll: top.length === 2 ? [top[0], top[1]] : undefined,
    opener: opener ?? (S.template?.id === "dump" ? (ro ? `ziua ${Math.max(1, dayNo)} 📸` : `day ${Math.max(1, dayNo)} dump 📸`) : ro ? `recap ziua ${Math.max(1, dayNo)}` : `night ${Math.max(1, dayNo)} recap`),
    lang: ro ? "ro" : "en",
  };
}

/* what a fan would type: first person, lowercase, their tone, their language; {artist} {time} {crew} filled in */
const LINES: Record<"en" | "ro", Record<"chill" | "hype" | "funny", Record<string, string[]>>> = {
  en: {
    chill: { intro: ["we made it", "ok here we go", "golden hour, costinești"], build: ["{artist} at {time}", "{crew} assembled", "front left, as promised"], drop: ["this one 🔊", "{artist}. no words", "i felt that"], peak: ["still going at {time}", "my voice is gone", "everyone sang"], outro: ["{time}. bed? no", "best night so far", "sunrise soon"] },
    hype: { intro: ["LET'S GOOO", "night {day} let's go", "we're here!!"], build: ["{artist} at {time} !!", "{crew} in the building", "getting closer to the front"], drop: ["THE DROP 🔊", "{artist} went crazy", "i'm screaming"], peak: ["{time} and not stopping", "louder!!", "best set of my life"], outro: ["{time}. not done", "again tomorrow", "night {day} 💚"] },
    funny: { intro: ["i said one set.", "hydration: 0%", "outfit survived 1 hour"], build: ["{artist} at {time}, legs already gone", "{crew}, lost and found", "said i'd be at the back. lie"], drop: ["my soul left at {time}", "my legs filed a complaint", "{artist} did this to me"], peak: ["it's {time}. help", "voice: gone. vibes: up", "sand in places"], outro: ["{time}. it was five sets.", "back home? no. kebab", "i regret nothing"] },
  },
  ro: {
    chill: { intro: ["am ajuns", "hai că începe", "apus în costinești"], build: ["{artist} la {time}", "{crew}, în formație completă", "în față, cum am zis"], drop: ["asta 🔊", "{artist}. fără cuvinte", "am simțit-o"], peak: ["încă aici la {time}", "am rămas fără voce", "a cântat toată lumea"], outro: ["{time}. somn? nu", "cea mai tare seară", "răsare soarele"] },
    hype: { intro: ["HAIDEEE", "ziua {day}, hai!!", "suntem aici!!"], build: ["{artist} la {time} !!", "{crew} a intrat", "tot mai aproape de scenă"], drop: ["DROP-UL 🔊", "{artist} a rupt tot", "țip"], peak: ["{time} și nu ne oprim", "mai tare!!", "cel mai tare set"], outro: ["{time}. nu ne oprim", "mâine iar", "ziua {day} 💗"] },
    funny: { intro: ["am zis un singur set.", "hidratare: 0%", "ținuta a rezistat o oră"], build: ["{artist} la {time}, picioarele deja ko", "{crew}, pierduți și găsiți", "am zis că stau în spate. minciună"], drop: ["sufletul meu a plecat la {time}", "picioarele au făcut plângere", "{artist} mi-a făcut asta"], peak: ["e {time}. ajutor", "voce: zero. vibe: maxim", "nisip peste tot"], outro: ["{time}. au fost cinci seturi.", "acasă? nu. shaorma", "nu regret nimic"] },
  },
};

/** The edit for a fan format: in the order the night happened, the pace of the format, captions in the fan's own words. */
function fanEdit(d: Directed): { edit: Directed["edit"]; opener?: string } {
  const id = S.template!.id, ro = fest() === "nb";
  const info = { crew: (L().myCrew(B().state)?.name as string)?.toLowerCase() ?? (ro ? "gașca" : "the crew"), day: Math.max(1, (D().days as { id: string }[]).findIndex((x) => x.id === L().storyDay().id) + 1) };
  let seq = d.edit.sequence.map((c) => ({ ...c }));
  if (id === "recap" || id === "mysets") seq.sort((a, b) => (S.tags.get(a.id) ? atMin(S.tags.get(a.id)!) : 9e9) - (S.tags.get(b.id) ? atMin(S.tags.get(b.id)!) : 9e9));
  const n = seq.length;
  seq = seq.map((c, i) => {
    const role = i === 0 ? "intro" : i === n - 1 && n > 2 ? "outro" : c.role === "drop" ? "drop" : i < n / 2 ? "build" : "peak";
    const pool = LINES[ro ? "ro" : "en"][S.tone][role];
    const tag = S.tags.get(c.id);
    const fill = (x: string) => x.replace("{artist}", tag ? tag.set.artist.toLowerCase() : ro ? "setul ăsta" : "this set").replace("{time}", tag ? clock(atMin(tag)) : ro ? "noaptea" : "tonight").replace("{crew}", info.crew).replace("{day}", String(info.day));
    const caption = d.source === "claude" ? c.caption : fill(pool[(i * 7 + c.id.length) % pool.length]);
    const beats = id === "dump" ? (i === 0 ? 6 : 1) : id === "recap" ? (i === 0 ? 7 : 6) : i === 0 ? 7 : 4;
    return { ...c, role: role as typeof c.role, caption, beats, effect: "punch-in" as const };
  });
  // a photo dump repeats the roll once, faster: that's the format
  if (id === "dump" && seq.length < 14) seq = [...seq, ...seq.slice(1).map((c) => ({ ...c, beats: 1 }))];
  return { edit: { ...d.edit, sequence: seq }, opener: d.source === "claude" ? d.edit.title.toLowerCase() : undefined };
}

function soundMode(): "song" | "clips" | "none" {
  const hasVideo = selectedShots().some((x) => x.kind === "video");
  if (S.sound === "song") return S.song ? "song" : "none";
  if (S.sound === "clips") return hasVideo ? "clips" : "none";
  if (S.sound === "none") return "none";
  return S.song ? "song" : hasVideo ? "clips" : "none";
}

let fontsP: Promise<void> | null = null;
function fontsReady() {
  return (fontsP ??= Promise.all(
    ['400 100px "Anton"', '600 40px "Geist Variable"', '800 40px "Geist Variable"', '600 40px "Inter Tight Variable"', '700 40px "Inter Tight Variable"', '800 100px "Inter Tight Variable"'].map((f) => document.fonts.load(f, "AĂȘȚ▼●→")),
  )
    .then(brandReady)
    .then(
      () => undefined,
      () => undefined,
    ));
}

/** The mockup's picture for a gallery key ('fest:N' = the Nth photo of this festival). */
function art(key: string) {
  const M = win.V6_MEDIA || {};
  if (key.startsWith("fest:")) {
    const list = L().fest(fest()).photos as string[];
    key = list[Number(key.slice(5)) % list.length];
  }
  return M[key] as string | undefined;
}

/** Last night's camera roll = the mockup's story gallery, loaded as real shots once per festival. */
function loadDemo() {
  if (S.loadingDemo) return S.loadingDemo;
  const f = fest();
  S.loadingDemo = (async () => {
    const g = (D().story.gallery as { id: string; art: string; big: string }[]) ?? [];
    const pre = new Set<string>((B().state.story?.shots as string[]) ?? []);
    for (const it of g) {
      const url = art(it.art);
      if (!url || S.fest !== f) continue;
      try {
        const shot = await shotFromUrl(url, it.big);
        if (S.fest !== f) return;
        const p = { shot, galleryId: it.id };
        S.pool.push(p);
        tagShot(p);
        if (pre.has(it.id)) S.selected.add(shot.id);
      } catch {
        /* a picture that does not decode */
      }
    }
    refresh();
  })();
  return S.loadingDemo;
}

function resetForFestival() {
  S.player?.stop();
  S.fest = fest();
  S.pool = S.pool.filter((p) => !p.galleryId); // keep the user's own uploads
  S.selected = new Set([...S.selected].filter((id) => S.pool.some((p) => p.shot.id === id)));
  S.loadingDemo = null;
  S.template = templates()[0];
  S.tags.clear();
  for (const p of S.pool) tagShot(p);
  S.challenge = null;
  S.challenges = [];
  S.directed = null;
  S.dirty = true;
  S.file = null;
  S.reel = null;
  S.player = null;
  S.playing = false;
}

/* ───────────── markup (mockup helpers + mockup classes) ───────────── */
function shotTile(p: Pick) {
  const { esc, icon } = h();
  const on = S.selected.has(p.shot.id);
  return (
    `<button type="button" class="shot${on ? " is-on" : ""}" data-studio="shot" data-id="${esc(p.shot.id)}" aria-pressed="${on}" aria-label="${esc(p.shot.label || "Shot")}">` +
    `<img class="shot__img" src="${p.shot.thumb}" alt="" draggable="false">` +
    `<span class="shot__mark" aria-hidden="true">${icon("check")}</span>` +
    (p.shot.kind === "video" ? `<span class="studio-badge">${icon("play")}${Math.round(p.shot.durationS ?? 0)}s</span>` : "") +
    (p.galleryId ? "" : `<span class="studio-badge studio-badge--mine">Yours</span>`) +
    (S.tags.get(p.shot.id) ? `<span class="studio-tag">${esc(S.tags.get(p.shot.id)!.set.artist)}</span>` : "") +
    `</button>`
  );
}

function shotsGrid() {
  const { icon } = h();
  return (
    `<div class="shots" id="shots">` +
    `<button type="button" class="shot studio-add" data-studio="add" aria-label="Add your photos and videos">${icon("camera")}<span>Add</span></button>` +
    S.pool.map(shotTile).join("") +
    Array.from({ length: S.uploading + (S.loadingDemo && !S.pool.some((p) => p.galleryId) ? 4 : 0) })
      .map(() => `<span class="shot studio-skel" aria-hidden="true"></span>`)
      .join("") +
    `</div>`
  );
}

function makeLabel() {
  const T = D().story, n = S.selected.size;
  if (n < MIN()) return h().fmt(T.minCta, { min: MIN() });
  if (S.directed && !S.dirty) return T.watchCta;
  return h().fmt(T.cta, { n });
}

function storycard() {
  const { esc } = h();
  const T = D().story;
  const first = selectedShots()[0] ?? S.pool[0]?.shot;
  const src = first?.thumb ?? art("fest:3") ?? "";
  return (
    `<article class="storycard" id="story-card"><img class="storycard__img" src="${src}" alt="" draggable="false"><span class="storycard__scrim"></span>` +
    `<div class="storycard__text"><h2 class="storycard__title">${esc(T.title)}</h2><p class="storycard__line">${esc(T.line)}</p></div></article>`
  );
}

function looks() {
  const { esc, icon } = h();
  return (
    `<div class="studio-looks" id="studio-looks">` +
    templates()
      .map((t) => {
        const on = t.id === S.template?.id;
        return (
          `<button type="button" class="studio-look${on ? " is-on" : ""}" data-studio="look" data-id="${t.id}" aria-pressed="${on}">` +
          `<span class="studio-look__art"><canvas data-look="${t.id}"></canvas>${t.side === "fan" ? "" : `<span class="studio-look__music">${icon("music")}${musicOf(t, fest()) === "trap" ? "Trap" : "House"} · ${BPM[musicOf(t, fest())]}</span>`}</span>` +
          `<span class="studio-look__name">${esc(t.name)}</span><span class="studio-look__line">${esc(t.line)}</span></button>`
        );
      })
      .join("") +
    `</div>`
  );
}

function challengesHTML() {
  const { esc, icon } = h();
  if (!S.challenges.length) return "";
  return S.challenges
    .map((c) => {
      const on = S.challenge?.id === c.id;
      return (
        `<article class="card studio-challenge${on ? " is-on" : ""}"><p class="studio-challenge__kicker">${icon("trophy")}<span>${esc(c.artist)} challenge${c.entries ? ` · ${c.entries} clip${c.entries === 1 ? "" : "s"} in` : ""}</span></p>` +
        `<h3 class="studio-challenge__title">${esc(c.prompt)}</h3>` +
        (c.prize ? `<p class="studio-challenge__line">${esc(c.prize)}</p>` : "") +
        h().btn({ label: on ? "You're in · film it, then send it" : "Join the challenge", variant: on ? "secondary" : "primary", block: true, sm: true, icon: on ? "check" : "camera", kind: "studio-join", id: c.id }) +
        `</article>`
      );
    })
    .join("");
}

function pickHTML() {
  const { btn, section, fineprint, fmt } = h();
  const T = D().story, n = S.selected.size;
  return (
    `<div class="studio">` +
    `<div data-part="challenges">${challengesHTML()}</div>` +
    `<div data-part="card">${storycard()}</div>` +
    `<div data-part="make">${btn({ label: makeLabel(), variant: "primary", block: true, icon: S.directed && !S.dirty && n >= MIN() ? "play" : "wand", disabled: n < MIN() || S.uploading > 0, elId: "story-make", kind: "studio-make" })}</div>` +
    section("Pick a look", looks(), "looks-section", fest() === "bp" ? "Beach, Please!" : "NIBIRU") +
    `<div data-part="shots">${section(T.shotsTitle, shotsGrid(), "shots-section", fmt(T.shotsCount, { n, of: S.pool.length }))}</div>` +
    fineprint(`${T.privateNote} Only small stills go to the AI; your videos stay on your phone.`) +
    `<input type="file" accept="image/*,video/*" multiple hidden data-studio="file">` +
    `</div>`
  );
}

function makingHTML() {
  const { esc, icon } = h();
  const T = D().story;
  const claude = S.directed?.source === "claude";
  const steps = [T.steps[0], S.directed ? (claude ? "Claude cut it to the beat" : "Cut to the beat on your phone") : T.steps[1], "Putting your best shot on the drop", T.steps[2]];
  const done = S.makingStep;
  const pct = (done / steps.length) * 100;
  return (
    `<div class="making" id="making"><h2 class="making__title">${esc(T.makingTitle)}</h2>` +
    `<div class="meter" id="making-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span class="meter__fill" style="width:${pct}%"></span></div>` +
    `<ul class="making__steps">` +
    steps.map((s, i) => `<li class="making__step${i < done ? " is-done" : ""}">${icon(i < done ? "check" : "clock")}<span>${esc(s)}</span></li>`).join("") +
    `</ul>` +
    (S.directed ? S.directed.edit.notes.slice(0, Math.max(0, done - 1)).map((n) => `<p class="note">${icon("spark")}<span>${esc(n)}</span></p>`).join("") : "") +
    `</div>`
  );
}

function readyHTML() {
  const { esc, icon, btn, fineprint } = h();
  const T = D().story;
  const d = S.directed!;
  const list = templates();
  return (
    `<div class="studio studio--ready">` +
    `<div class="player studio-player" id="player"><canvas></canvas>` +
    `<div class="player__bars" aria-hidden="true" data-part="bars"></div>` +
    `<button type="button" class="studio-player__tap" data-studio="play" aria-label="Play">${icon("play")}</button></div>` +
    `<div class="studio-formats" id="story-style" role="tablist">` +
    list.map((t) => `<button type="button" class="studio-chip${t.id === S.template?.id ? " is-on" : ""}" role="tab" aria-selected="${t.id === S.template?.id}" data-studio="look" data-id="${t.id}">${esc(t.name)}</button>`).join("") +
    `</div>` +
    `<div data-part="artist-controls">${fanControls()}</div>` +
    fineprint(`${d.source === "claude" ? "Written by Claude, in your words" : "Cut on your phone"} · ${S.reel ? `${S.reel.frames().length} story frames` : ""} · ${soundLine()}`) +
    `<div class="page__actions">` +
    `<div data-part="share">${shareBtn()}</div>` +
    btn({ label: "Pick other shots", variant: "secondary", block: true, icon: "image", kind: "studio-back" }) +
    `</div>` +
    `<div data-part="send">${sendHTML()}</div>` +
    `</div>`
  );
}

function fanControls() {
  const { esc } = h();
  const segOf = (id: string, opts: { id: string; label: string }[], value: string, kind: string) =>
    `<div class="seg" id="${id}" role="tablist">` +
    opts.map((o) => `<button type="button" class="seg__opt${o.id === value ? " is-on" : ""}" role="tab" aria-selected="${o.id === value}" data-studio="${kind}" data-id="${o.id}">${esc(o.label)}</button>`).join("") +
    `</div>`;
  const hasVideo = selectedShots().some((x) => x.kind === "video");
  const sounds = [
    ...(S.song ? [{ id: "song", label: "The set's song" }] : []),
    ...(hasVideo ? [{ id: "clips", label: "My clips' sound" }] : []),
    { id: "none", label: "No music" },
  ];
  return (
    segOf("story-tone", [{ id: "chill", label: "Chill" }, { id: "hype", label: "Hype" }, { id: "funny", label: "Funny" }], S.tone, "tone") +
    segOf("story-sound", sounds, soundMode(), "sound")
  );
}

function soundLine() {
  const m = soundMode();
  if (m === "song" && S.song) return `${S.song.track.title}, the song of the set`;
  if (m === "clips") return "your clips' own sound";
  return "no music: add your own in Instagram";
}

function songLine() {
  const main = mainArtist();
  if (S.song) {
    const m = Math.floor(S.song.info.hookStart / 60), sec = Math.round(S.song.info.hookStart % 60);
    return `Official audio: ${S.song.track.title} · hook at ${m}:${String(sec).padStart(2, "0")} · ${Math.round(S.song.info.bpm)} BPM`;
  }
  const style = musicOf(S.template!, fest()) === "trap" ? "trap 140" : "house 124";
  return main ? `${main.set.artist} hasn't added official audio yet · Demo beat, ${style} BPM` : `Demo beat, ${style} BPM`;
}

function artistControls() {
  if (S.template?.id !== "artist") return "";
  const { esc } = h();
  const segOf = (id: string, opts: { id: string; label: string }[], value: string, kind: string, cls = "") =>
    `<div class="seg${cls}" id="${id}" role="tablist">` +
    opts.map((o) => `<button type="button" class="seg__opt${o.id === value ? " is-on" : ""}" role="tab" aria-selected="${o.id === value}" data-studio="${kind}" data-id="${o.id}">${esc(o.label)}</button>`).join("") +
    `</div>`;
  return (
    `<div class="studio-formats">${FORMATS.map((f) => `<button type="button" class="studio-chip${f.id === S.format ? " is-on" : ""}" data-studio="format" data-id="${f.id}" title="${esc(f.line)}">${esc(f.name)}</button>`).join("")}</div>` +
    segOf("story-length", [{ id: "15", label: "15 s" }, { id: "30", label: "30 s" }, { id: "60", label: "60 s" }], String(S.lengthS), "length")
  );
}

function sendHTML() {
  const { esc, icon, btn } = h();
  const main = mainArtist();
  if (!main) return "";
  const artist = main.set.artist;
  if (L().isMinor(B().state))
    return `<p class="note studio-send">${icon("shield")}<span>Under 18: your clips stay private. Artists can't receive them, and nothing of yours is posted anywhere.</span></p>`;
  const sent = S.sent.filter((x) => x.artist === artist);
  const n = selectedShots().filter((sh) => S.tags.get(sh.id)?.set.artist === artist).length;
  if (sent.length) {
    const st = sent.flatMap((x) => x.statuses ?? []);
    const featured = st.filter((x) => x.status === "featured").length, approved = st.filter((x) => x.status === "approved").length;
    const line = featured ? `${artist} posted ${featured} of your clips. You're credited.` : approved ? `${artist}'s team picked ${approved} of your clips.` : `Waiting for ${artist}'s team to look at them.`;
    return (
      `<article class="card studio-send"><p class="studio-send__kicker">${icon("check")}<span>Sent to ${esc(artist)}</span></p><h3 class="studio-send__title">${esc(line)}</h3>` +
      `<p class="studio-send__line">You can withdraw them any time: they are deleted from ${esc(artist)}'s inbox at once.</p>` +
      btn({ label: "Withdraw my clips", variant: "secondary", block: true, sm: true, icon: "x", kind: "studio-withdraw" }) +
      `</article>`
    );
  }
  return (
    `<article class="card studio-send"><p class="studio-send__kicker">${icon("star")}<span>Send to ${esc(artist)}${S.challenge && S.challenge.artist === artist ? " · challenge" : ""}</span></p>` +
    `<h3 class="studio-send__title">Let ${esc(artist)} post your clips</h3>` +
    `<p class="studio-send__line">Their team can post them on TikTok and Instagram with credit to you. You get +150 XP${S.challenge?.prize ? ` and a shot at: ${esc(S.challenge.prize)}` : ""}. Withdraw any time.</p>` +
    `<label class="studio-field"><span>Your handle, for the credit (optional)</span><input type="text" inputmode="text" autocomplete="off" maxlength="30" placeholder="@yourname" value="${esc(S.handle)}" data-studio="handle"></label>` +
    `<label class="studio-check"><input type="checkbox" data-studio="consent"${S.consent ? " checked" : ""}><span>I filmed these, and ${esc(artist)} may post them with credit to me.</span></label>` +
    btn({ label: S.sending ? "Sending…" : `Send ${n} clip${n === 1 ? "" : "s"}${S.file ? " + my story" : ""} to ${artist}`, variant: "primary", block: true, icon: "send", kind: "studio-send", disabled: !S.consent || S.sending || !n }) +
    `</article>`
  );
}

function shareBtn() {
  const T = D().story;
  if (S.exporting !== null) return h().btn({ label: `Rendering your story · ${S.exporting}%`, variant: "primary", block: true, icon: "film", disabled: true });
  if (S.reel?.template.side === "fan") {
    const n = S.reel.frames().length;
    if (!S.frameFiles.length) return h().btn({ label: `Make ${n} story frame${n === 1 ? "" : "s"}`, variant: "primary", block: true, icon: "film", kind: "studio-frames", elId: "share-btn" });
    const { icon, esc } = h();
    return (
      `<div class="list studio-frames">` +
      S.frameFiles
        .map(
          (f, i) =>
            `<div class="row"><span class="row__icon">${icon("film")}</span><span class="row__body"><span class="row__title">Story ${i + 1} of ${S.frameFiles.length}</span><span class="row__sub">${esc(f.name)} · ${(f.size / 1e6).toFixed(1)} MB</span></span>` +
            `<span class="row__end"><button type="button" class="studio-chip" data-studio="frame-share" data-id="${i}">Share</button><button type="button" class="studio-chip" data-studio="frame-save" data-id="${i}">Save</button></span></div>`,
        )
        .join("") +
      `</div>` +
      h().btn({ label: "Post them in order: 1, 2, 3…", variant: "quiet", block: true, sm: true, icon: "info", disabled: true })
    );
  }
  return h().btn({ label: S.file ? T.shareCta : `${T.shareCta} · 1080 × 1920 with music`, variant: "primary", block: true, icon: "share", kind: "studio-share", elId: "share-btn" });
}

/* ───────────── hosts ───────────── */
let pickHost: HTMLElement | null = null;
let pageHost: HTMLElement | null = null;

function refresh() {
  if (pickHost?.isConnected) updatePick(pickHost);
  if (pageHost?.isConnected) {
    if (pageHost.dataset.view === "pick") updatePick(pageHost);
    else if (pageHost.dataset.view === "making") pageHost.innerHTML = makingHTML();
    else if (pageHost.dataset.view === "ready") updateReady(pageHost);
  }
}

function loadChallenges() {
  const f = fest();
  api
    .challenges(f)
    .then(({ challenges }) => {
      if (fest() !== f) return;
      S.challenges = challenges;
      refresh();
    })
    .catch(() => {});
}

function mountPick(host: HTMLElement) {
  host.dataset.view = "pick";
  host.innerHTML = pickHTML();
  drawLooks(host);
  loadChallenges();
  if (!S.pool.some((p) => p.galleryId)) void loadDemo();
}

function updatePick(host: HTMLElement) {
  const { section, fmt, btn } = h();
  const T = D().story, n = S.selected.size;
  const card = host.querySelector('[data-part="card"]');
  if (card) card.innerHTML = storycard();
  const ch = host.querySelector('[data-part="challenges"]');
  if (ch) ch.innerHTML = challengesHTML();
  const make = host.querySelector('[data-part="make"]');
  if (make) make.innerHTML = btn({ label: makeLabel(), variant: "primary", block: true, icon: S.directed && !S.dirty && n >= MIN() ? "play" : "wand", disabled: n < MIN() || S.uploading > 0, elId: "story-make", kind: "studio-make" });
  const shots = host.querySelector('[data-part="shots"]');
  if (shots) shots.innerHTML = section(T.shotsTitle, shotsGrid(), "shots-section", fmt(T.shotsCount, { n, of: S.pool.length }));
  host.querySelectorAll<HTMLElement>(".studio-look").forEach((el) => {
    const on = el.dataset.id === S.template?.id;
    el.classList.toggle("is-on", on);
    el.setAttribute("aria-pressed", String(on));
  });
  if (host.querySelectorAll("canvas[data-look]").length && !host.dataset.looksDrawn && S.pool.some((p) => p.galleryId)) drawLooks(host);
}

/* each look card shows a real frame from the reel engine (built from last night's camera roll); the selected one plays live */
const lookLoops = new WeakMap<HTMLCanvasElement, number>();
async function drawLooks(host: HTMLElement) {
  await loadDemo();
  await fontsReady();
  const demo = S.pool.filter((p) => p.galleryId).map((p) => p.shot).slice(0, 4);
  if (demo.length < 4 || !host.isConnected) return;
  host.dataset.looksDrawn = "1";
  const caps = fest() === "bp" ? ["we made it", "front left, as promised", "this one 🔊", "still going"] : ["am ajuns", "în față, cum am zis", "asta 🔊", "încă aici"];
  const roles = ["intro", "build", "drop", "peak"] as const;
  const edit = {
    title: fest() === "bp" ? "THURSDAY NIGHT" : "VARA PE PLANETĂ",
    subtitle: fest() === "bp" ? "Beach, Please! · Costinești 2026" : "Stațiunea NIBIRU • Costinești",
    vibe: "",
    sequence: demo.map((s, i) => ({ id: s.id, caption: caps[i], role: roles[i], beats: i === 0 ? 8 : 4, effect: (i === 2 ? "flash" : "punch-in") as "flash" | "punch-in", focusX: s.stats.focusX, focusY: s.stats.focusY, startS: 0 })),
    skipped: [],
    notes: [],
    hashtags: [],
  };
  const map = new Map(demo.map((s) => [s.id, s]));
  host.querySelectorAll<HTMLCanvasElement>("canvas[data-look]").forEach((cv) => {
    const t = TEMPLATES.find((x) => x.id === cv.dataset.look);
    if (!t) return;
    const fan = fanInfo();
    for (const sh of demo) {
      const tag = S.tags.get(sh.id);
      if (tag) (fan.times.set(sh.id, clock(atMin(tag))), fan.artists.set(sh.id, tag.set.artist));
    }
    if (fan.sets.length < 2) fan.sets = [...new Map([...demo].map((sh) => S.tags.get(sh.id)).filter(Boolean).map((tg) => [tg!.set.id, { artist: tg!.set.artist, time: tg!.set.time, stage: tg!.set.stage }])).values()];
    const reel = new Reel(cv, map, edit, t, { ...meta(), fan, bpm: 120 });
    const poster = t.side === "fan" ? (t.id === "dump" ? reel.segs[1]?.start + 0.3 || 1.6 : t.id === "crew" ? 1.6 : 2.2) : reel.dropAt + reel.beat * 2.2;
    reel.draw(poster);
    cancelAnimationFrame(lookLoops.get(cv) ?? 0);
    const t0 = performance.now();
    let last = 0;
    const loop = (now: number) => {
      if (!cv.isConnected) return;
      const sel = S.template?.id === t.id;
      if (sel && now - last > 40) {
        last = now;
        reel.draw(((now - t0) / 1000) % reel.outroStart);
      }
      lookLoops.set(cv, requestAnimationFrame(loop));
    };
    lookLoops.set(cv, requestAnimationFrame(loop));
  });
}

async function mountPage(host: HTMLElement) {
  if (S.directed && !S.dirty) return mountReady(host);
  if (S.selected.size >= MIN()) return startCut(host);
  host.dataset.view = "pick";
  host.innerHTML = pickHTML();
  drawLooks(host);
  if (!S.pool.some((p) => p.galleryId)) void loadDemo();
}

async function startCut(host: HTMLElement) {
  if (S.making) return;
  S.making = true;
  S.player?.stop();
  S.playing = false;
  S.directed = null;
  S.file = null;
  S.makingStep = 0;
  host.dataset.view = "making";
  host.innerHTML = makingHTML();
  const tick = setInterval(() => {
    if (S.makingStep < 1) {
      S.makingStep = 1;
      refresh();
    }
  }, 650);
  const day = L().storyDay();
  const fi = fanInfo();
  const who = {
    voice: "fan" as const, tone: S.tone,
    personal: { name: fi.name, crew: fi.crew, members: fi.members, sets: fi.sets, shotTimes: Object.fromEntries([...fi.times.entries()]) },
  };
  const [d] = await Promise.all([direct(selectedShots(), fest(), S.template!.name, meta().crew, day.long, who), fontsReady(), findSong().catch(() => undefined), new Promise((r) => setTimeout(r, 1300))]);
  clearInterval(tick);
  S.directed = d;
  S.dirty = false;
  for (let k = 1; k <= 4; k++) {
    S.makingStep = k;
    refresh();
    await new Promise((r) => setTimeout(r, k === 4 ? 500 : 700));
  }
  S.making = false;
  const live = pageHost?.isConnected ? pageHost : host;
  if (live.isConnected && live.dataset.view === "making") mountReady(live);
}

function mountReady(host: HTMLElement) {
  void refreshSent();
  host.dataset.view = "ready";
  host.innerHTML = readyHTML();
  const cv = host.querySelector<HTMLCanvasElement>(".studio-player canvas")!;
  buildReel(cv);
  try {
    B().act("story-built");
  } catch {
    /* the engine refused: nothing to book */
  }
}

function buildReel(cv: HTMLCanvasElement) {
  if (!S.directed) return;
  S.player?.stop();
  const map = new Map(S.pool.map((p) => [p.shot.id, p.shot]));
  if (S.template!.side === "fan") {
    const { edit, opener } = fanEdit(S.directed);
    const mode = soundMode();
    const bpm = mode === "song" && S.song ? S.song.info.bpm : 120;
    S.reel = new Reel(cv, map, edit, S.template!, { ...meta(), fan: fanInfo(opener), bpm, maxLen: 58 });
    S.reel.sound = mode;
    if (mode === "song" && S.song) S.reel.song = { buffer: S.song.info.buffer, offset: Math.max(0, S.song.info.hookStart - S.reel.dropAt) };
    if (import.meta.env.DEV) win.__reel = S.reel;
    S.player = new Player(S.reel, cv);
    S.player.onTime = (t) => {
      S.time = t;
      paintBars();
    };
    S.player.onEnd = () => {
      S.playing = false;
      paintPlay();
      setTimeout(() => S.reel?.draw(Math.min(1.6, S.reel.total)), 400);
    };
    S.playing = false;
    S.time = 0;
    S.frameFiles = [];
    S.reel.draw(Math.min(1.6, S.reel.total));
    paintBars();
    paintPlay();
    return;
  }
  const main = mainArtist();
  const artistCut = S.template!.id === "artist";
  const k = kit(main);
  const m = { ...meta(), artist: k, verified: true, maxLen: artistCut ? S.lengthS + 1 : 42 };
  const beat = 60 / (k?.bpm || BPM[musicOf(S.template!, fest())]);
  const edit = artistCut ? fitLength(S.directed.edit, S.lengthS, beat) : S.directed.edit;
  S.reel = new Reel(cv, map, edit, S.template!, m);
  if (S.song) S.reel.song = { buffer: S.song.info.buffer, offset: Math.max(0, S.song.info.hookStart - S.reel.dropAt) };
  if (import.meta.env.DEV) win.__reel = S.reel;
  S.player = new Player(S.reel, cv);
  S.player.onTime = (t) => {
    S.time = t;
    paintBars();
  };
  S.player.onEnd = () => {
    S.playing = false;
    paintPlay();
    setTimeout(() => S.reel?.draw(Math.min(1.2, S.reel.total)), 400);
  };
  S.playing = false;
  S.time = 0;
  S.reel.draw(Math.min(1.2, S.reel.total));
  paintBars();
  paintPlay();
}

function updateReady(host: HTMLElement) {
  host.querySelectorAll<HTMLElement>('#story-style [data-studio="look"]').forEach((el) => {
    const on = el.dataset.id === S.template?.id;
    el.classList.toggle("is-on", on);
    el.setAttribute("aria-selected", String(on));
  });
  const sh = host.querySelector('[data-part="share"]');
  if (sh) sh.innerHTML = shareBtn();
  const ac = host.querySelector('[data-part="artist-controls"]');
  if (ac) ac.innerHTML = artistControls();
  const sd = host.querySelector('[data-part="send"]');
  if (sd && !sd.contains(document.activeElement)) sd.innerHTML = sendHTML();
}

function paintBars() {
  const el = pageHost?.querySelector('[data-part="bars"]');
  if (!el || !S.reel) return;
  const r = S.reel, t = S.time;
  const segs = r.template.side === "fan" ? r.frames().map((f) => [f.start, f.end - f.start] as const) : [...r.segs.map((s) => [s.start, s.dur] as const), [r.outroStart, r.total - r.outroStart] as const];
  const html = segs.map(([st, du]) => `<i class="${t >= st + du ? "is-done" : t >= st ? "is-on" : ""}"><b style="width:${Math.max(0, Math.min(1, (t - st) / du)) * 100}%"></b></i>`).join("");
  el.innerHTML = html;
}

function paintPlay() {
  const tap = pageHost?.querySelector<HTMLElement>(".studio-player__tap");
  if (!tap) return;
  tap.classList.toggle("is-playing", S.playing || S.exporting !== null);
  tap.setAttribute("aria-label", S.playing ? "Stop" : "Play");
}

/* ───────────── actions ───────────── */
async function addFiles(files: FileList | null) {
  if (!files?.length) return;
  const arr = Array.from(files).slice(0, Math.max(0, MAX - S.pool.filter((p) => !p.galleryId).length));
  S.uploading = arr.length;
  refresh();
  let failed = 0;
  for (const f of arr) {
    const shot = await shotFromFile(f);
    S.uploading--;
    if (shot) {
      const p = { shot };
      S.pool.unshift(p);
      tagShot(p);
      if (S.selected.size < MAX) S.selected.add(shot.id);
      S.dirty = true;
    } else failed++;
    refresh();
  }
  if (failed) toast(`${failed} file${failed > 1 ? "s" : ""} couldn't be opened`);
}

/** The engine's own toast, so it looks and times like every other one. */
function toast(text: string) {
  B().act("studio-toast", { text });
}

async function exportAndShare() {
  if (!S.player || !S.reel || S.exporting !== null) return;
  if (!S.file) {
    S.exporting = 0;
    S.playing = true;
    refresh();
    paintPlay();
    const prev = S.player.onTime;
    S.player.onTime = (t, total) => {
      S.time = t;
      paintBars();
      const pct = Math.round((t / total) * 100);
      if (pct !== S.exporting) {
        S.exporting = pct;
        const sh = pageHost?.querySelector('[data-part="share"]');
        if (sh) sh.innerHTML = shareBtn();
      }
    };
    try {
      S.file = await S.player.record();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed");
    } finally {
      S.player.onTime = prev;
      S.exporting = null;
      S.playing = false;
      refresh();
      paintPlay();
    }
    if (!S.file) return;
  }
  B().act("open-share"); // the mockup's share sheet; its targets are handled below
}

/** Renders each story frame as its own video, in order, ready to post one after the other. */
async function exportFrames() {
  if (!S.player || !S.reel || S.exporting !== null) return;
  const frames = S.reel.frames();
  S.exporting = 0;
  S.playing = true;
  S.frameFiles = [];
  refresh();
  paintPlay();
  const prev = S.player.onTime;
  const total = S.reel.total;
  S.player.onTime = (t) => {
    S.time = t;
    paintBars();
    const pct = Math.round((t / total) * 100);
    if (pct !== S.exporting) {
      S.exporting = pct;
      const sh = pageHost?.querySelector('[data-part="share"]');
      if (sh) sh.innerHTML = shareBtn();
    }
  };
  try {
    for (let i = 0; i < frames.length; i++) S.frameFiles.push(await S.player.record(frames[i].start, frames[i].end, `my-story-${i + 1}`));
    S.file = S.frameFiles[0] ?? null;
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't make the frames");
  } finally {
    S.player.onTime = prev;
    S.exporting = null;
    S.playing = false;
    refresh();
    paintPlay();
  }
}

/** The share sheet's rows (TikTok, Instagram Stories, Save to phone) hand over the real file. */
function onShareTarget(target: string) {
  const file = S.file;
  if (!file) return;
  const title = S.directed?.edit.title ?? "Night story";
  const text = `${title} · ${(S.directed?.edit.hashtags ?? []).map((x) => "#" + x).join(" ")}`;
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
  };
  if (target === "save") return save();
  if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], title, text }).catch(() => {});
  else save();
}

/** Sends the originals of the shots from the artist's set (and the finished story, if made) with the fan's consent. */
async function sendToArtist() {
  const main = mainArtist();
  if (!main || !S.consent || S.sending || L().isMinor(B().state)) return;
  const artist = main.set.artist;
  const shots = selectedShots().filter((sh) => S.tags.get(sh.id)?.set.artist === artist);
  if (!shots.length) return;
  S.sending = true;
  refresh();
  try {
    const form = new FormData();
    const me = L().me(B().state);
    const items = [];
    for (let i = 0; i < shots.length; i++) {
      const sh = shots[i];
      const blob = sh.file ?? (await (await fetch(sh.url)).blob());
      form.append(`media_${i}`, blob, `clip-${i}.${sh.kind === "video" ? (blob.type.includes("quicktime") ? "mov" : "mp4") : blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg"}`);
      const tag = S.tags.get(sh.id)!;
      items.push({
        kind: sh.kind, label: sh.label, durationS: sh.durationS,
        time: `${String(Math.floor((tag.set.startMin + tag.minute) / 60) % 24).padStart(2, "0")}:${String((tag.set.startMin + tag.minute) % 60).padStart(2, "0")}`,
        song: S.songs.get(sh.id), stats: sh.stats,
      });
    }
    if (S.file) form.append("story", S.file, S.file.name);
    form.append(
      "meta",
      JSON.stringify({
        festival: fest(), artist, setId: main.set.id, stage: main.set.stage, day: main.set.dayLong, fanName: me?.name ?? "Fan",
        fanHandle: S.handle || undefined, challengeId: S.challenge?.artist === artist ? S.challenge.id : undefined, demo: shots.every((x) => x.demo), items,
      }),
    );
    const r = await api.sendClips(form);
    S.sent = [...S.sent, { submissionId: r.submissionId, token: r.revokeToken, artist, at: Date.now(), statuses: r.clips.map((c) => ({ id: c.id, status: c.status })) }];
    localStorage.setItem("banda.sent", JSON.stringify(S.sent));
    B().act("ugc-reward", { value: artist });
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't send them");
  } finally {
    S.sending = false;
    refresh();
  }
}

async function withdraw() {
  const main = mainArtist();
  if (!main) return;
  const mine = S.sent.filter((x) => x.artist === main.set.artist);
  for (const x of mine) await api.withdraw(x.submissionId, x.token).catch(() => {});
  S.sent = S.sent.filter((x) => x.artist !== main.set.artist);
  localStorage.setItem("banda.sent", JSON.stringify(S.sent));
  toast(`Withdrawn: ${main.set.artist} no longer has your clips`);
  refresh();
}

/** What the artist's team did with what you sent. */
async function refreshSent() {
  let changed = false;
  for (const x of S.sent) {
    const r = await api.submission(x.submissionId).catch(() => null);
    if (r && JSON.stringify(r.statuses) !== JSON.stringify(x.statuses)) {
      x.statuses = r.statuses;
      changed = true;
    }
  }
  if (changed) {
    localStorage.setItem("banda.sent", JSON.stringify(S.sent));
    refresh();
  }
}

function onClick(e: MouseEvent) {
  const t = e.target as HTMLElement | null;
  if (!t?.closest) return;
  // the share sheet lives outside our hosts: listen for its target rows
  const shareRow = t.closest<HTMLElement>('[data-act="share"]');
  if (shareRow?.dataset.value && S.file) onShareTarget(shareRow.dataset.value);

  const host = t.closest<HTMLElement>(".studio-host");
  if (!host) return;
  const el = t.closest<HTMLElement>("[data-studio], [data-kind^='studio-']");
  if (!el) return;
  const what = el.dataset.studio ?? el.dataset.kind;
  if (what === "add") host.querySelector<HTMLInputElement>('input[data-studio="file"]')?.click();
  else if (what === "shot") {
    const id = el.dataset.id!;
    if (S.selected.has(id)) S.selected.delete(id);
    else if (S.selected.size < MAX) S.selected.add(id);
    S.dirty = true;
    refresh();
  } else if (what === "look") {
    const tpl = TEMPLATES.find((x) => x.id === el.dataset.id);
    if (!tpl || S.exporting !== null) return;
    S.template = tpl;
    S.file = null;
    refresh();
    if (host.dataset.view === "ready") {
      const cv = host.querySelector<HTMLCanvasElement>(".studio-player canvas");
      if (cv) buildReel(cv);
    }
  } else if (what === "studio-make") {
    if (S.selected.size < MIN()) return;
    if (host.id === "studio-page") void (S.directed && !S.dirty ? mountReady(host) : startCut(host));
    else B().act("story-make"); // opens the story page; mountPage cuts or replays
  } else if (what === "play") {
    if (!S.player || S.exporting !== null) return;
    if (S.playing) {
      S.player.stop();
      S.playing = false;
    } else {
      S.playing = true;
      void S.player.play();
    }
    paintPlay();
  } else if (what === "format" || what === "length") {
    if (S.exporting !== null) return;
    if (what === "format") S.format = el.dataset.id as Format;
    else S.lengthS = Number(el.dataset.id) as 15 | 30 | 60;
    S.file = null;
    refresh();
    const cv = host.querySelector<HTMLCanvasElement>(".studio-player canvas");
    if (cv) buildReel(cv);
  } else if (what === "tone" || what === "sound") {
    if (S.exporting !== null) return;
    if (what === "tone") {
      S.tone = el.dataset.id as typeof S.tone;
      localStorage.setItem("banda.tone", S.tone);
    } else S.sound = el.dataset.id as typeof S.sound;
    S.file = null;
    host.querySelectorAll(`[data-studio="${what}"]`).forEach((x) => x.classList.toggle("is-on", x === el));
    const cv = host.querySelector<HTMLCanvasElement>(".studio-player canvas");
    if (cv) buildReel(cv);
    refresh();
  } else if (what === "studio-frames") void exportFrames();
  else if (what === "frame-share" || what === "frame-save") {
    const f = S.frameFiles[Number(el.dataset.id)];
    if (!f) return;
    if (what === "frame-share" && navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {});
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
    }
  } else if (what === "studio-join") {
    const c = S.challenges.find((x) => x.id === el.dataset.id);
    if (!c) return;
    S.challenge = S.challenge?.id === c.id ? null : c;
    if (S.challenge) {
      toast(`You're in: ${c.artist}'s challenge. Film it, make your story, send it.`);
    }
    refresh();
  } else if (what === "studio-send") void sendToArtist();
  else if (what === "studio-withdraw") void withdraw();
  else if (what === "studio-share") void exportAndShare();
  else if (what === "studio-back") {
    S.player?.stop();
    S.playing = false;
    host.dataset.view = "pick";
    host.innerHTML = pickHTML();
    drawLooks(host);
  }
}

function onChange(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t?.dataset?.studio === "file") {
    void addFiles(t.files);
    t.value = "";
  } else if (t?.dataset?.studio === "consent") {
    S.consent = t.checked;
    const sd = t.closest('[data-part="send"]');
    if (sd) sd.innerHTML = sendHTML();
  }
}

function onInput(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t?.dataset?.studio === "handle") {
    S.handle = t.value.trim().replace(/^@?/, t.value.trim() ? "@" : "").slice(0, 31);
    localStorage.setItem("banda.handle", S.handle);
  }
}

/** Watches the engine's paints: mounts a host the moment it appears, follows festival switches. */
export function startStudio() {
  const root = document.getElementById("banda-root");
  if (!root || !win.BANDA) return;
  if (import.meta.env.DEV) win.__studio = S;
  root.addEventListener("click", onClick, true);
  root.addEventListener("change", onChange);
  root.addEventListener("input", onInput);
  const sync = () => {
    if (fest() !== S.fest) {
      resetForFestival();
      pickHost && delete pickHost.dataset.mounted;
      pageHost && delete pageHost.dataset.mounted;
    }
    const pick = document.getElementById("studio-pick");
    if (pick && (pick !== pickHost || !pick.dataset.mounted)) {
      pickHost = pick;
      pick.dataset.mounted = "1";
      mountPick(pick);
    }
    const page = document.getElementById("studio-page");
    if (page && (page !== pageHost || !page.dataset.mounted)) {
      pageHost = page;
      page.dataset.mounted = "1";
      void mountPage(page);
    }
    if (!page && S.playing) {
      S.player?.stop();
      S.playing = false;
    }
  };
  new MutationObserver(sync).observe(root, { childList: true, subtree: true });
  sync();
}
