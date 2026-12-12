/* The reel renderer: draws any frame of the story at time t onto a 1080 × 1920 canvas.
   Every template is built from the festivals' own design language (see DESIGN.md):
   - Beach, Please!: the site's thermal night-vision hero, the official app's green ▼ ticker and magenta triangles, the line-up artist cards.
   - NIBIRU: nibiru.net's pink-lit 24px frames, two-tone bold caps, pink → lilac → blue neon.
   Pure Canvas 2D with blend modes only (no ctx.filter: Safari on iPhone ignores it), so preview and export look the same everywhere.
   Blur and bloom come from down-scaled copies; layouts (full, card, split, grid, frame) are chosen per shot from its role. */
import type { Edit, Cut, Role } from "./director";
import type { Shot } from "./media";
import { BPM, type MusicStyle } from "./music";
import { lineAt, type Lyric } from "../artist/lyrics";

export const W = 1080;
export const H = 1920;

export type TemplateId = "thermal" | "official" | "lineup" | "drop" | "promenada" | "vhs" | "artist" | "recap" | "mysets" | "crew" | "dump";
/** side: "fan" = a personal story for the attendee's own Instagram; "artist" = branded looks for the festival's and the artist's accounts. */
export type Template = { id: TemplateId; name: string; line: string; fest: ("bp" | "nb")[]; music: MusicStyle | "fest"; swatch: string[]; side?: "fan" | "artist" };
export const TEMPLATES: Template[] = [
  { id: "recap", name: "Night recap", line: "Your night hour by hour, with the times", fest: ["bp", "nb"], music: "fest", swatch: ["#FFFFFF", "#000000"], side: "fan" },
  { id: "mysets", name: "My line-up", line: "The sets you saw, checked off", fest: ["bp", "nb"], music: "fest", swatch: ["#F4F1EA", "#000000"], side: "fan" },
  { id: "crew", name: "The crew", line: "Your people, tagged, and a poll", fest: ["bp", "nb"], music: "fest", swatch: ["#833AB4", "#FCAF45"], side: "fan" },
  { id: "dump", name: "Photo dump", line: "Fast, messy, a lot of shots", fest: ["bp", "nb"], music: "fest", swatch: ["#FFFFFF", "#FD1D1D"], side: "fan" },
  { side: "artist", id: "thermal", name: "Night Vision", line: "The site's thermal green, bursting into colour on the drop", fest: ["bp"], music: "trap", swatch: ["#00FF00", "#050505"] },
  { side: "artist", id: "official", name: "Official App", line: "Green ▼ ticker, magenta triangles, sticker captions", fest: ["bp"], music: "trap", swatch: ["#00FF00", "#E24CF8"] },
  { side: "artist", id: "lineup", name: "Line-up Card", line: "Every shot gets the headliner treatment", fest: ["bp"], music: "trap", swatch: ["#FF453A", "#00FF00"] },
  { side: "artist", id: "drop", name: "Drop", line: "Pink-lit frames, two-tone caps, the night's clock", fest: ["nb"], music: "house", swatch: ["#FFA0D1", "#000000"] },
  { side: "artist", id: "promenada", name: "Promenada", line: "Pink → lilac → blue neon, glow and light leaks", fest: ["nb"], music: "house", swatch: ["#FF78BE", "#6EA0FF"] },
  { side: "artist", id: "vhs", name: "Rave Tape", line: "Camcorder, timecode, tracking noise", fest: ["bp", "nb"], music: "fest", swatch: ["#FF3B3B", "#E8E8E8"] },
  { side: "artist", id: "artist", name: "Artist Cut", line: "The artist's own song, lyrics, credits and release card", fest: ["bp", "nb"], music: "fest", swatch: ["#FFFFFF", "#111111"] },
];
/** How an Artist Cut tells the moment (the UGC formats that work on TikTok and Reels). */
export type Format = "story" | "pov" | "louder" | "beforeafter" | "split" | "lyrics";
export const FORMATS: { id: Format; name: string; line: string }[] = [
  { id: "story", name: "Story", line: "Best moments, cut to the song" },
  { id: "pov", name: "POV", line: "POV: front left when it drops" },
  { id: "louder", name: "Louder", line: "The crowd sings louder than the speakers" },
  { id: "beforeafter", name: "Before / after", line: "The second before the drop, and after" },
  { id: "split", name: "Stage + crowd", line: "Split screen, stage on top, crowd below" },
  { id: "lyrics", name: "Lyrics", line: "Karaoke captions on the official lyrics" },
];
/** The artist side of a reel: whose song it is, how to sell it, who filmed it. */
export type ArtistKit = {
  name: string; song?: string; released?: boolean; releaseDate?: string; linkLabel?: string; color?: string;
  fans?: string[]; format?: Format; lyrics?: Lyric[]; stage?: string; bpm?: number;
};
/** A face to pixelate, in 0–1 coordinates of the shot's own picture. */
export type FaceBox = { x: number; y: number; w: number; h: number };
export const musicOf = (t: Template, fest: "bp" | "nb"): MusicStyle => (t.music === "fest" ? (fest === "bp" ? "trap" : "house") : t.music);

/** The attendee's own night, for the fan formats: who they were with, what they saw, when. */
export type FanInfo = {
  name: string; crew?: string; members: string[]; day: number; dayName: string; place: string;
  sets: { artist: string; time: string; stage: string }[];
  stats: { sets: number; hours: number; friends: number };
  times: Map<string, string>; artists: Map<string, string>;
  song?: { title: string; artist: string }; countdownDays: number; nextName: string;
  poll?: [string, string]; opener: string; lang: "en" | "ro";
};
export type Meta = { fest: "bp" | "nb"; crew?: string; dayLabel: string; dateStamp: string; artist?: ArtistKit; verified?: boolean; blur?: Map<string, FaceBox[]>; maxLen?: number; fan?: FanInfo; bpm?: number };
type Layout = "full" | "card" | "split" | "grid" | "frame";
type Rect = { x: number; y: number; w: number; h: number };
type Seg = Cut & { start: number; dur: number; shot: Shot; layout: Layout; alt: { shot: Shot; cut: Cut }[]; idx: number };

const FULL: Rect = { x: 0, y: 0, w: W, h: H };
const OUTRO_BEATS = 8;

/* the two brands, as the canvas needs them */
const BRAND = {
  bp: {
    accent: "#00FF00", accentRGB: "0,255,0", ink: "#000", second: "#E24CF8", red: "#FF453A", bg: "#050505",
    display: (s: number) => `400 ${s}px "Anton", Impact, sans-serif`,
    ui: (s: number, w = 800) => `${w} ${s}px "Geist Variable", "Geist", system-ui, sans-serif`,
    track: 0, sep: "▼", dates: "8–12 JULY 2026", place: "NIBIRU, COSTINEȘTI",
    hashColor: "#00FF00",
  },
  nb: {
    accent: "#FFA0D1", accentRGB: "255,147,217", ink: "#000", second: "#BCE7FF", red: "#C1A5FC", bg: "#000",
    display: (s: number) => `800 ${s}px "Inter Tight Variable", "Inter Tight", "Helvetica Neue", Arial, sans-serif`,
    ui: (s: number, w = 700) => `${w} ${s}px "Inter Tight Variable", "Inter Tight", "Helvetica Neue", Arial, sans-serif`,
    track: -0.025, sep: "●", dates: "24 IUN – 5 SEPT 2026", place: "COSTINEȘTI",
    hashColor: "#FFA0D1",
  },
};

const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeBack = (x: number) => {
  const k = clamp01(x), c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
const easeIO = (x: number) => {
  const k = clamp01(x);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/* the festivals' own logo files, from their websites (public/brand, see DESIGN.md) */
const BRAND_SRC = { bp: "/brand/bp-logo-tight.svg", nb: "/brand/nibiru-logo.svg", planet: "/brand/nibiru-planet.webp" } as const;
const brandImgs: Partial<Record<keyof typeof BRAND_SRC, HTMLImageElement>> = {};
let brandP: Promise<void> | null = null;
/** Resolves once the logo files are decoded (a file that fails to load is simply not drawn). */
export function brandReady() {
  return (brandP ??= Promise.all(
    (Object.keys(BRAND_SRC) as (keyof typeof BRAND_SRC)[]).map(
      (k) =>
        new Promise<void>((res) => {
          const i = new Image();
          i.decoding = "async";
          i.onload = () => {
            brandImgs[k] = i;
            res();
          };
          i.onerror = () => res();
          i.src = BRAND_SRC[k];
        }),
    ),
  ).then(() => undefined));
}
if (typeof window !== "undefined") void brandReady();

let grainTile: HTMLCanvasElement | null = null;
function grain() {
  if (grainTile) return grainTile;
  const c = canvas(256, 256);
  const x = c.getContext("2d")!;
  const d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return (grainTile = c);
}
let scanTile: HTMLCanvasElement | null = null;
function scanlines() {
  if (scanTile) return scanTile;
  const c = canvas(8, 6);
  const x = c.getContext("2d")!;
  x.fillStyle = "rgba(0,0,0,0.38)";
  x.fillRect(0, 0, 8, 2);
  return (scanTile = c);
}

/** Splits a caption into 1–3 balanced lines. */
function lines(text: string): string[] {
  const w = text.trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return w;
  if (w.length === 2) return w;
  if (w.length === 3) return w[0].length + w[1].length <= w[2].length + 2 ? [`${w[0]} ${w[1]}`, w[2]] : [w[0], `${w[1]} ${w[2]}`];
  const half = Math.ceil(w.length / 2);
  return [w.slice(0, half).join(" "), w.slice(half).join(" ")];
}

const LINEUP_LABEL: Record<Role, string> = { intro: "Opening act", build: "Special guest", drop: "Headliner", peak: "Headliner", outro: "Closing set" };

export class Reel {
  readonly segs: Seg[];
  readonly total: number;
  readonly beat: number;
  readonly music: MusicStyle;
  readonly outroStart: number;
  readonly dropAt: number;
  private ctx: CanvasRenderingContext2D;
  private main: CanvasRenderingContext2D;
  private layerC: HTMLCanvasElement | null = null;
  private get layer() {
    return (this.layerC ??= canvas(W, H));
  }
  private bloomA = canvas(270, 480);
  private bloomB = canvas(68, 120);
  private tiny = canvas(36, 64);
  private pix = canvas(12, 12);
  private b: (typeof BRAND)["bp"];
  /** The official song under the reel (set by the caller): the buffer, and where in it the reel starts. */
  song?: { buffer: AudioBuffer; offset: number };
  /** What the reel sounds like: the generated beat, the official song, the fan's own clips, or nothing (music added in Instagram). */
  sound: "beat" | "song" | "clips" | "none" = "beat";

  /** Story frames (Instagram shows each up to 15 s): cut at shot boundaries, the end card joins the last frame when it fits. */
  frames(): { start: number; end: number }[] {
    const out: { start: number; end: number }[] = [];
    let a = 0;
    for (const s of this.segs) {
      if (s.start + s.dur - a > 15 && s.start > a) {
        out.push({ start: a, end: s.start });
        a = s.start;
      }
    }
    if (this.total - a > 15) {
      out.push({ start: a, end: this.outroStart });
      a = this.outroStart;
    }
    out.push({ start: a, end: this.total });
    return out;
  }

  constructor(
    cv: HTMLCanvasElement,
    shots: Map<string, Shot>,
    readonly edit: Edit,
    public template: Template,
    private meta: Meta,
  ) {
    cv.width = W;
    cv.height = H;
    this.main = this.ctx = cv.getContext("2d", { alpha: false })!;
    this.b = BRAND[meta.fest];
    this.music = musicOf(template, meta.fest);
    this.beat = 60 / (meta.bpm || meta.artist?.bpm || BPM[this.music]);
    let t = 0;
    const segs: Seg[] = [];
    for (const c of edit.sequence) {
      const shot = shots.get(c.id);
      if (!shot) continue;
      const dur = c.beats * this.beat;
      segs.push({ ...c, start: t, dur, shot, layout: "full", alt: [], idx: segs.length });
      t += dur;
      if (t > (meta.maxLen ?? 42)) break;
    }
    // pick a layout for every shot, and the extra shots split screens and grids need
    segs.forEach((s, i) => {
      s.layout = this.layoutFor(s, segs.length);
      const need = s.layout === "grid" ? 3 : s.layout === "split" ? 1 : 0;
      for (let k = 1; k <= need; k++) {
        const o = segs[(i + k * 2 + segs.length) % segs.length] ?? segs[(i + k) % segs.length];
        s.alt.push({ shot: o.shot, cut: o });
      }
    });
    this.segs = segs;
    this.outroStart = t;
    this.total = t + OUTRO_BEATS * this.beat;
    this.dropAt = this.segs.find((s) => s.role === "drop")?.start ?? this.segs[1]?.start ?? 0;
  }

  private layoutFor(s: Cut & { idx: number }, n: number): Layout {
    const long = s.beats >= 4;
    const id = this.template.id;
    const grid = n >= 4 && long && s.role === "peak";
    const split = n >= 2 && long && s.role === "peak";
    switch (id) {
      case "thermal":
      case "promenada":
        return split ? "split" : "full";
      case "official":
        if (grid) return "grid";
        return s.role === "build" && s.idx % 2 === 1 ? "card" : "full";
      case "lineup":
        if (grid) return "grid";
        return s.role === "drop" ? "full" : "card";
      case "drop":
        if (s.role === "intro" || s.role === "build" || s.role === "outro") return "frame";
        return split ? "split" : "full";
      case "artist":
        if (this.meta.artist?.format === "split" && n >= 2) return "split";
        return split ? "split" : "full";
      default:
        return "full";
    }
  }

  sections() {
    return [...this.segs.map((s) => ({ start: s.start, end: s.start + s.dur, role: s.role as Role | string })), { start: this.outroStart, end: this.total, role: "outro-card" }];
  }

  segAt(t: number) {
    for (let i = this.segs.length - 1; i >= 0; i--) if (t >= this.segs[i].start) return i;
    return 0;
  }

  /* ───────────── primitives ───────────── */
  private src(shot: Shot): [number, number] {
    if (shot.kind === "video") {
      const v = shot.el as HTMLVideoElement;
      return [v.videoWidth || shot.w, v.videoHeight || shot.h];
    }
    return [shot.w, shot.h];
  }

  /** Draws the shot to cover r, zoomed by scale toward (fx, fy), clipped to r (rounded if radius). */
  private cover(shot: Shot, r: Rect, scale: number, fx: number, fy: number, dx = 0, radius = 0) {
    const c = this.ctx;
    const [sw, sh] = this.src(shot);
    if (!sw || !sh) return;
    const k = Math.max(r.w / sw, r.h / sh) * scale;
    const dw = sw * k, dh = sh * k;
    let x = r.x + r.w / 2 - dw * fx, y = r.y + r.h / 2 - dh * fy;
    x = Math.min(r.x, Math.max(r.x + r.w - dw, x)) + dx;
    y = Math.min(r.y, Math.max(r.y + r.h - dh, y));
    const clip = r !== FULL || radius > 0;
    if (clip) {
      c.save();
      c.beginPath();
      if (radius) c.roundRect(r.x, r.y, r.w, r.h, radius);
      else c.rect(r.x, r.y, r.w, r.h);
      c.clip();
    }
    try {
      c.drawImage(shot.el, x, y, dw, dh);
    } catch {
      /* a video frame that is not ready yet */
    }
    const faces = this.meta.blur?.get(shot.id);
    if (faces?.length) this.pixelate(shot, faces, x, y, dw, dh, sw, sh);
    if (clip) c.restore();
  }

  /** Bystanders' faces: each box is drawn from a 12-pixel copy, so it reads as a mosaic. */
  private pixelate(shot: Shot, faces: FaceBox[], x: number, y: number, dw: number, dh: number, sw: number, sh: number) {
    const c = this.ctx, p = this.pix.getContext("2d")!;
    const smooth = c.imageSmoothingEnabled;
    for (const f of faces) {
      const pad = 0.25;
      const fx = Math.max(0, f.x - f.w * pad), fy = Math.max(0, f.y - f.h * pad), fw = Math.min(1 - fx, f.w * (1 + 2 * pad)), fh = Math.min(1 - fy, f.h * (1 + 2 * pad));
      try {
        p.clearRect(0, 0, 12, 12);
        p.drawImage(shot.el, fx * sw, fy * sh, fw * sw, fh * sh, 0, 0, 12, 12);
        c.imageSmoothingEnabled = false;
        c.drawImage(this.pix, x + fx * dw, y + fy * dh, fw * dw, fh * dh);
      } catch {
        /* not ready */
      }
    }
    c.imageSmoothingEnabled = smooth;
  }

  /** A soft, darkened full-frame copy of the shot (blur by down-scaling). */
  private backdrop(shot: Shot, dark = 0.5) {
    const tx = this.tiny.getContext("2d")!;
    const [sw, sh] = this.src(shot);
    if (sw && sh) {
      const k = Math.max(36 / sw, 64 / sh);
      try {
        tx.drawImage(shot.el, (36 - sw * k) / 2, (64 - sh * k) / 2, sw * k, sh * k);
      } catch {
        /* not ready */
      }
    }
    const c = this.ctx;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(this.tiny, -40, -60, W + 80, H + 120);
    c.fillStyle = `rgba(0,0,0,${dark})`;
    c.fillRect(0, 0, W, H);
  }

  /** Glow: a blurred copy of the frame, screened back on top. */
  private bloom(amount: number) {
    if (amount <= 0) return;
    const a = this.bloomA.getContext("2d")!, b = this.bloomB.getContext("2d")!;
    a.drawImage(this.ctx.canvas, 0, 0, 270, 480);
    b.drawImage(this.bloomA, 0, 0, 68, 120);
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = amount;
    c.imageSmoothingQuality = "high";
    c.drawImage(this.bloomB, 0, 0, W, H);
    c.restore();
  }

  private contrast(amount: number) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = amount;
    c.drawImage(c.canvas, 0, 0);
    c.restore();
  }

  /** The site's thermal night-vision grade: monochrome, punchy, multiplied green, lifted green blacks. */
  private thermal() {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "saturation";
    c.fillStyle = "#808080";
    c.fillRect(0, 0, W, H);
    c.restore();
    this.contrast(0.7);
    c.save();
    c.globalCompositeOperation = "multiply";
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#3DFF3D");
    g.addColorStop(1, "#00C21A");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    c.fillStyle = "#001A04";
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  private font(size: number, kind: "display" | "ui" = "display", weight?: number) {
    this.ctx.font = kind === "display" ? this.b.display(size) : this.b.ui(size, weight);
    const ls = kind === "display" ? this.b.track * size : 0;
    if ("letterSpacing" in this.ctx) (this.ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${ls}px`;
  }
  private tracking(px: number) {
    if ("letterSpacing" in this.ctx) (this.ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
  }

  private tri(x: number, y: number, w: number, color: string, rot = 0, alpha = 1, stroke = 0) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.globalAlpha *= alpha;
    c.beginPath();
    c.moveTo(-w / 2, -w * 0.43);
    c.lineTo(w / 2, -w * 0.43);
    c.lineTo(0, w * 0.43);
    c.closePath();
    if (stroke) {
      c.strokeStyle = color;
      c.lineWidth = stroke;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
    c.restore();
  }

  private pill(x: number, y: number, text: string, bg: string, ink: string, size = 34, align: "left" | "center" = "left", weight = 800) {
    const c = this.ctx;
    c.save();
    this.font(size, "ui", weight);
    const tw = c.measureText(text).width;
    const h = size * 1.9, w = tw + size * 1.4;
    const x0 = align === "center" ? x - w / 2 : x;
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(x0, y - h / 2, w, h, h / 2);
    c.fill();
    c.fillStyle = ink;
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.fillText(text, x0 + size * 0.7, y + size * 0.04);
    c.restore();
    return w;
  }

  private ticker(y: number, h: number, t: number, text: string, speed: number, rot = 0) {
    const c = this.ctx;
    c.save();
    c.translate(W / 2, y);
    c.rotate(rot);
    if (this.meta.fest === "bp") c.fillStyle = "#00FF00";
    else {
      const g = c.createLinearGradient(-W / 2, 0, W / 2, 0);
      g.addColorStop(0, "rgb(255,120,190)");
      g.addColorStop(0.45, "rgb(160,120,220)");
      g.addColorStop(1, "rgb(110,160,255)");
      c.fillStyle = g;
    }
    c.fillRect(-W, -h / 2, W * 2, h);
    c.fillStyle = "#000";
    const size = this.meta.fest === "bp" ? h * 0.66 : h * 0.44;
    if (this.meta.fest === "bp") this.font(size);
    else {
      this.font(size, "ui", 800);
      this.tracking(size * 0.08);
    }
    c.textBaseline = "middle";
    const unit = `${text}   ${this.b.sep}   `;
    const uw = c.measureText(unit).width;
    let x = -W - (((t * speed) % uw) + uw) % uw;
    while (x < W) {
      c.fillText(unit, x, size * 0.05);
      x += uw;
    }
    c.restore();
  }

  /** The official Beach, Please! logo (beach-please.ro, bplogo.svg), h tall, top edge at y. */
  private logoBP(x: number, y: number, h: number, alpha = 1, align: "left" | "center" = "left") {
    const img = brandImgs.bp;
    if (!img?.naturalWidth) return;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.drawImage(img, align === "center" ? x - w / 2 : x, y, w, h);
    c.restore();
  }

  /** The official NIBIRU logo (nibiru.net header SVG, white), h tall, centred vertically on y. */
  private logoNB(x: number, y: number, h: number, alpha = 1, align: "left" | "right" | "center" = "left") {
    const img = brandImgs.nb;
    if (!img?.naturalWidth) return;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.drawImage(img, align === "right" ? x - w : align === "center" ? x - w / 2 : x, y - h / 2, w, h);
    c.restore();
  }

  /** NIBIRU's own planet (nibiru.net icon), d wide, centred on (cx, cy). */
  private planetNB(cx: number, cy: number, d: number, alpha = 1) {
    const img = brandImgs.planet;
    if (!img?.naturalWidth || d <= 0) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.drawImage(img, cx - d / 2, cy - d / 2, d, d);
    c.restore();
  }

  private pulse(t: number) {
    if (t < this.dropAt) return 0;
    const ph = (t % this.beat) / this.beat;
    return Math.exp(-ph * 7);
  }

  /* ───────────── layouts ───────────── */
  private kb(s: Seg, t: number) {
    const lt = t - s.start;
    const p = clamp01(lt / s.dur);
    const dir = s.idx % 2 ? -1 : 1;
    let scale = s.idx % 3 === 2 ? 1.16 - 0.1 * easeIO(p) : 1.05 + 0.1 * easeIO(p);
    scale += this.pulse(t) * 0.025;
    if (s.effect === "punch-in") scale += 0.22 * (1 - easeOut(lt / 0.3));
    if (s.effect === "slow-zoom") scale = 1.02 + 0.16 * easeIO(p);
    const fx = 0.5 + (s.focusX - 0.5) * (0.4 + 0.6 * p);
    const fy = 0.5 + (s.focusY - 0.5) * (0.4 + 0.6 * p);
    return { scale, fx, fy, drift: dir * 26 * (p - 0.5), lt, p };
  }

  /** Is this shot drawn in thermal green right now? (Night Vision: green until the drop, colour after, strobing on peaks.) */
  private isThermal(s: Seg, t: number) {
    if (this.template.id !== "thermal") return false;
    if (s.role === "intro" || s.role === "build" || s.role === "outro") return true;
    if (s.role === "peak") {
      const lt = t - s.start;
      return lt < this.beat * 2 && Math.floor(lt / (this.beat / 2)) % 2 === 1;
    }
    return false;
  }

  private drawLayout(s: Seg, t: number) {
    const c = this.ctx;
    const { scale, fx, fy, drift, lt } = this.kb(s, t);
    const B = this.beat;
    switch (s.layout) {
      case "full":
        this.cover(s.shot, FULL, scale, fx, fy, drift);
        break;
      case "card": {
        c.fillStyle = this.b.bg;
        c.fillRect(0, 0, W, H);
        const lineup = this.template.id === "lineup";
        if (lineup) this.burst(W / 2, 760, t, s.idx % 2 ? this.b.red : "#00FF00");
        else this.backdrop(s.shot, 0.55);
        const enter = easeBack(lt / 0.42);
        const card: Rect = lineup ? { x: 70, y: 360, w: 940, h: 1150 } : { x: 90, y: 330, w: 900, h: 1220 };
        const oy = (1 - enter) * 120;
        const r = { ...card, y: card.y + oy };
        if (!lineup) this.tri(r.x + r.w - 40, r.y - 10, 560, "#E24CF8", 0.12 * (1 - enter) + 0.06, clamp01(lt / 0.2));
        c.save();
        c.shadowColor = "rgba(0,0,0,0.85)";
        c.shadowBlur = 80;
        c.shadowOffsetY = 40;
        c.fillStyle = "#0C0D0C";
        c.beginPath();
        c.roundRect(r.x, r.y, r.w, r.h, 44);
        c.fill();
        c.restore();
        this.cover(s.shot, r, scale * 0.98, fx, fy, 0, 44);
        // card floor + inner highlight, like the site's depth tokens
        c.save();
        c.beginPath();
        c.roundRect(r.x, r.y, r.w, r.h, 44);
        c.clip();
        const fl = c.createLinearGradient(0, r.y + r.h * 0.5, 0, r.y + r.h);
        fl.addColorStop(0, "rgba(0,0,0,0)");
        fl.addColorStop(1, "rgba(0,0,0,0.85)");
        c.fillStyle = fl;
        c.fillRect(r.x, r.y, r.w, r.h);
        c.restore();
        c.save();
        c.lineWidth = lineup ? 3 : 6;
        const flash = this.pulse(t);
        c.strokeStyle = lineup ? `rgba(255,255,255,${0.14 + flash * 0.5})` : "#00FF00";
        c.beginPath();
        c.roundRect(r.x, r.y, r.w, r.h, 44);
        c.stroke();
        c.restore();
        break;
      }
      case "split": {
        const parts = [s, ...s.alt.map((a) => ({ ...a.cut, shot: a.shot }))].slice(0, 2);
        const second = this.template.id === "artist" && this.meta.artist?.format === "split" ? 1 : easeOut((lt - B) / 0.3);
        const gap = 10;
        const top: Rect = { x: 0, y: 0, w: W, h: H / 2 - gap / 2 };
        const bot: Rect = { x: 0, y: H / 2 + gap / 2, w: W, h: H / 2 - gap / 2 };
        c.fillStyle = this.b.bg;
        c.fillRect(0, 0, W, H);
        if (second <= 0) this.cover(parts[0].shot, FULL, scale, fx, fy, drift);
        else {
          const k = second;
          this.cover(parts[0].shot, { x: 0, y: 0, w: W, h: lerp(H, top.h, k) }, scale, parts[0].focusX, parts[0].focusY);
          this.cover(parts[1].shot, { ...bot, x: (1 - k) * W }, 1.08 + 0.06 * this.pulse(t), parts[1].focusX, parts[1].focusY);
          c.fillStyle = this.b.accent;
          c.fillRect(0, H / 2 - gap / 2, W * k, gap);
        }
        break;
      }
      case "grid": {
        c.fillStyle = this.b.bg;
        c.fillRect(0, 0, W, H);
        if (this.template.id === "lineup") this.burst(W / 2, H / 2, t, "#00FF00");
        const parts = [s, ...s.alt.map((a) => ({ ...a.cut, shot: a.shot }))];
        const pad = 50, gap = 26, cw = (W - pad * 2 - gap) / 2, ch = 700;
        const y0 = (H - ch * 2 - gap) / 2;
        parts.slice(0, 4).forEach((p, k) => {
          const appear = easeBack((lt - k * (B / 2)) / 0.32);
          if (appear <= 0) return;
          const cx = pad + (k % 2) * (cw + gap), cy = y0 + Math.floor(k / 2) * (ch + gap);
          const sc = 0.7 + 0.3 * appear;
          const r: Rect = { x: cx + (cw * (1 - sc)) / 2, y: cy + (ch * (1 - sc)) / 2, w: cw * sc, h: ch * sc };
          c.save();
          c.globalAlpha = clamp01(appear);
          this.cover(p.shot, r, 1.06, p.focusX, p.focusY, 0, 36);
          const fl = c.createLinearGradient(0, r.y + r.h * 0.55, 0, r.y + r.h);
          fl.addColorStop(0, "rgba(0,0,0,0)");
          fl.addColorStop(1, "rgba(0,0,0,0.8)");
          c.beginPath();
          c.roundRect(r.x, r.y, r.w, r.h, 36);
          c.save();
          c.clip();
          c.fillStyle = fl;
          c.fillRect(r.x, r.y, r.w, r.h);
          c.restore();
          c.strokeStyle = this.template.id === "official" ? "#00FF00" : "rgba(255,255,255,0.16)";
          c.lineWidth = this.template.id === "official" ? 5 : 3;
          c.stroke();
          // each card is named like a line-up tile
          this.font(64);
          c.fillStyle = "#fff";
          c.textBaseline = "alphabetic";
          const name = k === 0 ? "" : p.caption.slice(0, 14);
          let fs = 64;
          while (c.measureText(name).width > r.w - 60 && fs > 30) this.font((fs -= 4));
          c.fillText(name, r.x + 28, r.y + r.h - 30);
          c.restore();
        });
        break;
      }
      case "frame": {
        c.fillStyle = "#000";
        c.fillRect(0, 0, W, H);
        const r: Rect = { x: 60, y: 300, w: 960, h: 1250 };
        this.nbFrame(s.shot, r, 48, scale, fx, fy, drift, lt);
        break;
      }
    }
  }

  /** nibiru.net's hero frame: rounded 24px (48 at 2x), pink hairline and glow, pink fade at the bottom. */
  private nbFrame(shot: Shot, r: Rect, radius: number, scale: number, fx: number, fy: number, drift = 0, lt = 1) {
    const c = this.ctx;
    const glow = 0.5 + 0.5 * easeOut(lt / 0.5);
    c.save();
    c.shadowColor = `rgba(255,147,217,${0.45 * glow})`;
    c.shadowBlur = 90;
    c.fillStyle = "#000";
    c.beginPath();
    c.roundRect(r.x, r.y, r.w, r.h, radius);
    c.fill();
    c.restore();
    this.cover(shot, r, scale, fx, fy, drift, radius);
    c.save();
    c.beginPath();
    c.roundRect(r.x, r.y, r.w, r.h, radius);
    c.clip();
    const g1 = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g1.addColorStop(0, "rgba(0,0,0,0)");
    g1.addColorStop(0.47, "rgba(255,147,217,0)");
    g1.addColorStop(1, "rgba(255,147,217,0.33)");
    c.fillStyle = g1;
    c.fillRect(r.x, r.y, r.w, r.h);
    const g2 = c.createLinearGradient(0, r.y + r.h * 0.35, 0, r.y + r.h);
    g2.addColorStop(0, "rgba(0,0,0,0)");
    g2.addColorStop(1, "rgba(0,0,0,0.72)");
    c.fillStyle = g2;
    c.fillRect(r.x, r.y, r.w, r.h);
    c.restore();
    c.save();
    c.strokeStyle = "rgba(255,147,217,0.6)";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(r.x, r.y, r.w, r.h, radius);
    c.stroke();
    c.restore();
  }

  /** The artist-card light burst from the line-up page: a glow with slowly turning rays. */
  private burst(x: number, y: number, t: number, color: string) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "screen";
    const g = c.createRadialGradient(x, y, 0, x, y, 760);
    g.addColorStop(0, color === "#00FF00" ? "rgba(0,255,0,0.55)" : "rgba(255,69,58,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.translate(x, y);
    c.rotate(t * 0.12);
    c.fillStyle = color === "#00FF00" ? "rgba(0,255,0,0.16)" : "rgba(255,69,58,0.16)";
    for (let k = 0; k < 14; k++) {
      c.rotate((Math.PI * 2) / 14);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-24 - hash(k) * 30, -1200);
      c.lineTo(24 + hash(k + 3) * 30, -1200);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  /** Draws shot i (layout + per-shot grade) into the current context. */
  private drawShot(i: number, t: number) {
    const s = this.segs[i];
    this.drawLayout(s, t);
    if (this.isThermal(s, t)) this.thermal();
  }

  /** Renders shot i into the off-screen layer (for crossfades, whips and wipes). */
  private toLayer(i: number, t: number, thermal?: boolean) {
    const lc = this.layer.getContext("2d", { alpha: false })!;
    this.ctx = lc;
    const s = this.segs[i];
    this.drawLayout(s, t);
    if (thermal ?? this.isThermal(s, t)) this.thermal();
    this.ctx = this.main;
    return this.layer;
  }

  /* ───────────── looks over the picture ───────────── */
  private grade(t: number, s: Seg) {
    const c = this.ctx, id = this.template.id;
    if (id === "thermal") {
      this.bloom(this.isThermal(s, t) ? 0.5 : 0.28);
      if (!this.isThermal(s, t)) this.contrast(0.18);
    } else if (id === "official") {
      this.contrast(0.22);
    } else if (id === "lineup") {
      if (s.layout === "full") this.contrast(0.2);
    } else if (id === "promenada") {
      c.save();
      c.globalCompositeOperation = "soft-light";
      c.globalAlpha = 0.6;
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "rgb(255,120,190)");
      g.addColorStop(0.45, "rgb(160,120,220)");
      g.addColorStop(1, "rgb(110,160,255)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = "screen";
      for (let k = 0; k < 3; k++) {
        const ph = t * (0.16 + k * 0.05) + k * 2.1;
        const x = W * (0.5 + 0.65 * Math.sin(ph)), y = H * (0.25 + 0.55 * Math.cos(ph * 0.7 + k));
        const lg = c.createRadialGradient(x, y, 0, x, y, 640 + 180 * Math.sin(ph * 1.3));
        lg.addColorStop(0, k === 1 ? "rgba(110,160,255,0.5)" : "rgba(255,120,190,0.5)");
        lg.addColorStop(1, "rgba(0,0,0,0)");
        c.globalAlpha = 0.6;
        c.fillStyle = lg;
        c.fillRect(0, 0, W, H);
      }
      c.restore();
      this.bloom(0.42);
    } else if (id === "drop") {
      if (s.layout !== "frame") {
        const fl = c.createLinearGradient(0, H * 0.47, 0, H);
        fl.addColorStop(0, "rgba(255,147,217,0)");
        fl.addColorStop(1, "rgba(255,147,217,0.33)");
        c.fillStyle = fl;
        c.fillRect(0, 0, W, H);
        this.bloom(0.2);
      }
    } else if (id === "artist") {
      this.contrast(0.2);
      this.bloom(0.16);
    } else if (id === "vhs") {
      c.save();
      c.globalCompositeOperation = "saturation";
      c.globalAlpha = 0.35;
      c.fillStyle = "#808080";
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = "soft-light";
      c.globalAlpha = 0.3;
      c.fillStyle = "#2040ff";
      c.fillRect(0, 0, W, H);
      c.restore();
      this.bloom(0.25);
    }
    if (s.layout === "full" || s.layout === "split") {
      const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,0.55)");
      c.fillStyle = v;
      c.fillRect(0, 0, W, H);
      const fl = c.createLinearGradient(0, H * 0.5, 0, H);
      fl.addColorStop(0, "rgba(0,0,0,0)");
      fl.addColorStop(1, "rgba(0,0,0,0.6)");
      c.fillStyle = fl;
      c.fillRect(0, H * 0.5, W, H * 0.5);
    }
  }

  private chrome(t: number, s: Seg) {
    if (this.template.id === "artist") return this.artistChrome(t, s);
    const c = this.ctx, id = this.template.id, b = this.b;
    const lt = t - s.start;
    if (id === "thermal") {
      // viewfinder corners + the site's hero meta line + the green ▼ ticker
      c.save();
      c.strokeStyle = "rgba(255,255,255,0.85)";
      c.lineWidth = 5;
      const m = 56, L = 70;
      for (const [x, y, sx, sy] of [[m, m + 60, 1, 1], [W - m, m + 60, -1, 1], [m, H - m - 160, 1, -1], [W - m, H - m - 160, -1, -1]] as const) {
        c.beginPath();
        c.moveTo(x, y + sy * L);
        c.lineTo(x, y);
        c.lineTo(x + sx * L, y);
        c.stroke();
      }
      c.restore();
      this.logoBP(100, 136, 118);
      c.save();
      this.font(30, "ui", 800);
      this.tracking(3);
      c.fillStyle = "#fff";
      c.textAlign = "right";
      const sec = Math.floor(t) + 23 * 3600 + 41 * 60 + 7;
      const tc = [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60].map((n) => String(n).padStart(2, "0")).join(":");
      c.fillText(`● ${tc}`, W - 96, 186);
      c.restore();
      this.ticker(H - 110, 78, t, `${b.dates}   ▼   ${b.place}   ▼   THE WORLD'S LARGEST HIP-HOP FESTIVAL`, 150);
    } else if (id === "official") {
      this.ticker(118, 70, t, `BEACH, PLEASE! 2026   ▼   ${b.dates}   ▼   ${(this.meta.crew ?? "FIND YOUR PEOPLE").toUpperCase()}`, 170);
      this.logoBP(64, 176, 118);
      // magenta ▼s that pop in on every cut and bounce on the beat after the drop
      const enter = easeBack(lt / 0.4);
      const side = s.idx % 2 ? 1 : -1;
      if (s.layout === "full") {
        const bump = 1 + this.pulse(t) * 0.06;
        this.tri(W / 2 + side * 380, 470 + (1 - enter) * -300, 420 * bump, "#E24CF8", side * 0.1, 0.92);
        this.tri(W / 2 - side * 420, H - 520 + (1 - enter) * 300, 220 * bump, "#E24CF8", -side * 0.2, 0, 8);
      }
      if (t >= this.dropAt) {
        const ph = (t % this.beat) / this.beat;
        c.save();
        c.strokeStyle = "#00FF00";
        c.globalAlpha = Math.exp(-ph * 5) * 0.9;
        c.lineWidth = 22;
        c.strokeRect(11, 11, W - 22, H - 22);
        c.restore();
      }
    } else if (id === "lineup") {
      // the site's year tabs, then the big artist marquee
      if (s.layout === "card") {
        c.save();
        this.font(26, "ui", 800);
        const years = ["2026", "2025", "2024", "2023"];
        let x = 70;
        c.fillStyle = "#161816";
        c.beginPath();
        c.roundRect(60, 196, 640, 92, 46);
        c.fill();
        years.forEach((y, k) => {
          const w = 140;
          if (k === 0) {
            c.fillStyle = "#2C2F2C";
            c.beginPath();
            c.roundRect(x, 206, w, 72, 36);
            c.fill();
          }
          c.fillStyle = k === 0 ? "#fff" : "rgba(255,255,255,0.5)";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(y, x + w / 2, 243);
          x += w + 18;
        });
        c.restore();
        // the card's label and name, bottom-left like the site
        const card: Rect = { x: 70, y: 360 + (1 - easeBack(lt / 0.42)) * 120, w: 940, h: 1150 };
        c.save();
        this.font(30, "ui", 800);
        this.tracking(3);
        c.fillStyle = "#00FF00";
        c.fillText(LINEUP_LABEL[s.role].toUpperCase(), card.x + 50, card.y + card.h - 210);
        c.restore();
      }
      c.save();
      c.fillStyle = "rgba(5,5,5,0.9)";
      c.fillRect(0, H - 290, W, 170);
      c.strokeStyle = "rgba(255,255,255,0.09)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, H - 290);
      c.lineTo(W, H - 290);
      c.moveTo(0, H - 120);
      c.lineTo(W, H - 120);
      c.stroke();
      const names = this.segs.map((x) => x.caption);
      this.font(118);
      c.textBaseline = "middle";
      const sep = "   ▼   ";
      const unit = names.join(sep) + sep;
      const uw = c.measureText(unit).width;
      let x = -((t * 190) % uw);
      while (x < W) {
        // draw word by word so the ▼ can be green
        let xx = x;
        names.forEach((n) => {
          c.fillStyle = "#fff";
          c.fillText(n, xx, H - 200);
          xx += c.measureText(n).width;
          c.fillStyle = "#00FF00";
          c.fillText(sep, xx, H - 200);
          xx += c.measureText(sep).width;
        });
        x += uw;
      }
      c.restore();
    } else if (id === "drop") {
      c.save();
      // pink-dot eyebrow, as on nibiru.net
      c.fillStyle = "#FFA0D1";
      c.beginPath();
      c.arc(84, 200, 11, 0, Math.PI * 2);
      c.fill();
      this.font(32, "ui", 700);
      this.tracking(3);
      c.textBaseline = "middle";
      c.fillText(`DROP · ${b.place}`, 110, 202);
      c.restore();
      this.logoNB(W - 80, 202, 40, 1, "right");
      // a pink pill CTA under the frame (or over the full-bleed shot)
      const tag = `#NIBIRU2026  →`;
      this.pill(60, H - 190, tag, "#FFA0D1", "#000", 36, "left", 700);
    } else if (id === "promenada") {
      this.logoNB(80, 170, 46);
      this.ticker(H - 100, 70, t, `STAȚIUNEA NIBIRU   ●   ${b.dates}   ●   PROMENADA   ●   ${b.place}`, 140);
    } else if (id === "vhs") {
      c.save();
      c.fillStyle = c.createPattern(scanlines(), "repeat")!;
      c.fillRect(0, 0, W, H);
      const by = ((t * 260) % (H + 300)) - 150;
      c.globalCompositeOperation = "screen";
      c.globalAlpha = 0.22;
      c.drawImage(grain(), 0, (t * 977) % 200, 256, 40, 0, by, W, 90);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
      this.font(54, "ui", 800);
      c.fillStyle = "#fff";
      c.shadowColor = "rgba(0,0,0,0.8)";
      c.shadowBlur = 6;
      c.fillText("PLAY ▶", 70, 150);
      if (Math.floor(t * 2) % 2 === 0) {
        c.fillStyle = "#FF2B2B";
        c.beginPath();
        c.arc(W - 220, 132, 18, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#fff";
      c.fillText("REC", W - 190, 150);
      const sec = Math.floor(t) + 23 * 3600 + 41 * 60;
      const hh = String(Math.floor(sec / 3600) % 24).padStart(2, "0"), mm = String(Math.floor(sec / 60) % 60).padStart(2, "0"), ss = String(sec % 60).padStart(2, "0");
      this.font(46, "ui", 700);
      c.fillText(`${this.meta.dateStamp}   ${hh}:${mm}:${ss}`, 70, H - 100);
      c.restore();
    }
  }

  /* ───────────── type ───────────── */
  /** Kinetic caption: each line rises out of a mask, staggered, with a little overshoot. */
  private caption(s: Seg, lt: number, t = 0) {
    if (this.template.id === "artist") {
      const o = this.artistCaption(s, t);
      if (o === null) return;
      s = { ...s, caption: o };
    }
    const c = this.ctx, id = this.template.id, b = this.b;
    if (!s.caption || lt < 0.05) return;
    if (s.layout === "grid") return this.sticker(s.caption, lt, W / 2, H / 2, true);
    if (id === "official") return this.sticker(s.caption, lt, W / 2, s.focusY > 0.6 ? H * 0.3 : H * 0.7, false);
    if (id === "vhs") return this.vhsCaption(s.caption, lt);
    const lineupCard = id === "lineup" && s.layout === "card";
    const ls = lineupCard ? [s.caption] : lines(s.caption);
    const bp = this.meta.fest === "bp";
    const drop = s.role === "drop";
    let size: number, x: number, bottom: number, maxW: number, align: CanvasTextAlign = "left";
    if (id === "lineup" && s.layout === "card") {
      const cardY = 360 + (1 - easeBack(lt / 0.42)) * 120;
      size = 170;
      maxW = 840;
      x = 120;
      bottom = cardY + 1150 - 60;
    } else if (s.layout === "frame") {
      size = 128;
      maxW = 860;
      x = 110;
      bottom = 300 + 1250 - 70;
    } else if (drop) {
      size = bp ? 300 : 190;
      maxW = 960;
      x = W / 2;
      align = "center";
      bottom = H * 0.62;
    } else {
      size = bp ? 220 : 136;
      maxW = 920;
      x = 80;
      bottom = id === "thermal" ? H - 250 : id === "promenada" ? H - 210 : id === "drop" ? H - 300 : H - 330;
      if (s.focusY > 0.66) bottom = H * 0.42;
    }
    this.font(size);
    const widest = Math.max(...ls.map((l) => c.measureText(l).width));
    if (widest > maxW) size *= maxW / widest;
    // Romanian Ș/Ț hang below the baseline: give the next line room so the comma doesn't read as an accent
    const below = /[ȘȚşţŞŢșț,;]/.test(ls.slice(0, -1).join(""));
    const lh = size * (bp ? (below ? 1.04 : 0.9) : below ? 1.1 : 0.98);
    this.font(size);
    c.save();
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    // BP: the last line goes green (the site's "LARGEST"); NB: the first line goes pink (nibiru.net headings)
    const accentLine = bp ? ls.length - 1 : 0;
    ls.forEach((l, j) => {
      const k = easeBack((lt - 0.06 - j * 0.08) / 0.34);
      if (k <= 0) return;
      const y = bottom - (ls.length - 1 - j) * lh;
      c.save();
      c.beginPath();
      c.rect(0, y - lh * 1.05, W, lh * 1.42);
      c.clip();
      const yy = y + (1 - k) * lh;
      const accent = ls.length > 1 ? j === accentLine : drop || (!bp && j === 0);
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 40;
      c.shadowOffsetY = 8;
      c.fillStyle = accent ? b.accent : "#fff";
      if (drop && bp) {
        c.shadowColor = "rgba(0,255,0,0.6)";
        c.shadowBlur = 60 * (0.4 + this.pulse(lt + this.dropAt) * 0.6);
        c.shadowOffsetY = 0;
      }
      c.fillText(l, x, yy);
      c.restore();
    });
    c.restore();
  }

  /** The official app's sticker captions: green and magenta blocks with black caps, popping in. */
  private sticker(text: string, lt: number, cx: number, cy: number, center: boolean) {
    const c = this.ctx;
    const ls = lines(text);
    const bp = this.meta.fest === "bp";
    let size = center ? 150 : 170;
    this.font(size);
    const widest = Math.max(...ls.map((l) => c.measureText(l).width));
    if (widest > 820) size *= 820 / widest;
    this.font(size);
    const lh = size * 1.12;
    const y0 = cy - ((ls.length - 1) * lh) / 2;
    ls.forEach((l, j) => {
      const k = easeBack((lt - 0.05 - j * 0.09) / 0.3);
      if (k <= 0) return;
      const tw = c.measureText(l).width;
      c.save();
      c.translate(cx + (j % 2 ? 30 : -30), y0 + j * lh);
      c.rotate(-0.07 + j * 0.03);
      c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
      c.globalAlpha = clamp01(k * 1.5);
      const padX = size * 0.22, padY = size * 0.1;
      c.fillStyle = j % 2 && bp ? "#E24CF8" : this.b.accent;
      c.fillRect(-tw / 2 - padX, -size * 0.56 - padY, tw + padX * 2, size * 1.06 + padY * 2);
      c.fillStyle = "#000";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(l, 0, size * 0.05);
      c.restore();
    });
  }

  private vhsCaption(text: string, lt: number) {
    const c = this.ctx;
    const k = easeOut((lt - 0.08) / 0.32);
    if (k <= 0) return;
    let size = 130;
    this.font(size, "ui", 800);
    const tw = c.measureText(text).width;
    if (tw > 920) size *= 920 / tw;
    this.font(size, "ui", 800);
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.globalAlpha = k * 0.8;
    c.fillStyle = "#FF2BD6";
    c.fillText(text, W / 2 - 7, H * 0.72);
    c.fillStyle = "#2BFFF2";
    c.fillText(text, W / 2 + 7, H * 0.72);
    c.globalAlpha = k;
    c.fillStyle = "#fff";
    c.fillText(text, W / 2, H * 0.72);
    c.restore();
  }

  /** Opening title over the first shot: the site's hero, in each festival's voice. */
  private title(lt: number) {
    const c = this.ctx, b = this.b;
    const bp = this.meta.fest === "bp";
    const inK = easeOut(lt / 0.5);
    const out = clamp01((lt - 2.5) / 0.35);
    if (out >= 1) return;
    const a = inK * (1 - out);
    c.save();
    c.globalAlpha = a;
    const shade = c.createLinearGradient(0, H * 0.3, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.75)");
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    const words = this.edit.title.trim().split(/\s+/).slice(0, 4);
    const tl = words.length <= 2 ? words : [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")];
    let size = bp ? 250 : 150;
    this.font(size);
    const widest = Math.max(...tl.map((w) => c.measureText(w).width));
    if (widest > 930) size *= 930 / widest;
    const below = /[ȘȚşţŞŢșț,;]/.test(tl.slice(0, -1).join(""));
    const lh = size * (bp ? (below ? 1.02 : 0.88) : below ? 1.1 : 0.98);
    const x = 75;
    const baseY = H - 420 - (tl.length - 1) * lh;
    // meta line above the title
    c.save();
    c.textBaseline = "alphabetic";
    if (bp) {
      this.font(36, "ui", 800);
      this.tracking(3);
      c.fillStyle = "#fff";
      const t1 = b.dates;
      c.fillText(t1, x, baseY - lh - 10);
      let xx = x + c.measureText(t1).width + 22;
      c.fillStyle = "#00FF00";
      c.fillText("▼", xx, baseY - lh - 10);
      xx += c.measureText("▼").width + 22;
      c.fillStyle = "#fff";
      c.fillText(b.place, xx, baseY - lh - 10);
    } else {
      c.fillStyle = "#FFA0D1";
      c.beginPath();
      c.arc(x + 10, baseY - lh - 22, 11, 0, Math.PI * 2);
      c.fill();
      this.font(34, "ui", 700);
      this.tracking(3);
      c.fillText(`STAȚIUNEA NIBIRU · ${b.place}`, x + 36, baseY - lh - 10);
    }
    c.restore();
    this.font(size);
    c.textBaseline = "alphabetic";
    tl.forEach((w, i) => {
      const wk = easeBack((lt - 0.12 - i * 0.1) / 0.4);
      if (wk <= 0) return;
      const y = baseY + i * lh;
      c.save();
      c.beginPath();
      c.rect(0, y - lh, W, lh * 1.32);
      c.clip();
      const accent = bp ? i === tl.length - 1 && tl.length > 1 : i === 0;
      c.fillStyle = accent ? b.accent : "#fff";
      c.shadowColor = "rgba(0,0,0,0.45)";
      c.shadowBlur = 40;
      c.fillText(w, x, y + (1 - wk) * lh);
      c.restore();
    });
    c.save();
    this.font(40, "ui", bp ? 600 : 600);
    c.fillStyle = bp ? "rgba(255,255,255,0.75)" : "#FFA4D7";
    c.fillText(this.edit.subtitle, x, baseY + (tl.length - 1) * lh + 80);
    c.restore();
    if (!bp) this.clockBoxes(x, baseY + (tl.length - 1) * lh + 150, lt);
    c.restore();
  }

  /** nibiru.net's countdown digits, here counting the night. */
  private clockBoxes(x: number, y: number, t: number) {
    const c = this.ctx;
    const sec = Math.floor(t) + 23 * 3600 + 41 * 60 + 7;
    const parts = [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60];
    const labels = ["ORA", "MIN", "SEC"];
    c.save();
    parts.forEach((v, i) => {
      const bx = x + i * 190;
      c.fillStyle = "rgba(17,17,17,0.88)";
      c.beginPath();
      c.roundRect(bx, y, 150, 150, 24);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.1)";
      c.lineWidth = 2;
      c.stroke();
      this.font(86, "ui", 800);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(v).padStart(2, "0"), bx + 75, y + 70);
      this.font(22, "ui", 700);
      c.fillStyle = "rgba(255,255,255,0.55)";
      c.fillText(labels[i], bx + 75, y + 128);
      if (i < 2) {
        this.font(70, "ui", 800);
        c.fillStyle = "rgba(255,255,255,0.4)";
        c.fillText(":", bx + 170, y + 66);
      }
    });
    c.restore();
  }

  private outro(lt: number) {
    const c = this.ctx, b = this.b;
    const bp = this.meta.fest === "bp";
    const dur = this.total - this.outroStart;
    const k = easeOut(lt / 0.5);
    const last = this.segs[this.segs.length - 1];
    if (last) {
      this.cover(last.shot, FULL, 1.2 + lt * 0.02, last.focusX, last.focusY);
      if (bp) this.thermal();
    }
    c.fillStyle = `rgba(0,0,0,${0.5 + 0.35 * k})`;
    c.fillRect(0, 0, W, H);
    c.save();
    if (bp) {
      // the wordmark drops in on its triangle
      const drop = easeBack(lt / 0.55);
      c.save();
      c.translate(0, (1 - drop) * -500);
      this.logoBP(W / 2, 250, 500, clamp01(lt / 0.2), "center");
      c.restore();
      c.globalAlpha = k;
      c.textAlign = "left";
      this.font(150);
      c.fillStyle = "#fff";
      c.fillText("SEE YOU", 80, H * 0.62);
      c.fillStyle = "#00FF00";
      c.fillText("IN 2027", 80, H * 0.62 + 136);
      this.font(34, "ui", 800);
      this.tracking(3);
      c.fillStyle = "#fff";
      c.fillText("7–11 JULY 2027   ▼   NIBIRU, COSTINEȘTI", 84, H * 0.62 + 220);
    } else {
      const rk = easeBack(lt / 0.6);
      c.save();
      c.shadowColor = "rgba(255,147,217,0.9)";
      c.shadowBlur = 60;
      this.planetNB(W / 2, H * 0.27, 380 * rk, clamp01(lt / 0.2));
      c.restore();
      this.logoNB(W / 2, H * 0.27 + 290, 64, clamp01((lt - 0.25) / 0.3), "center");
      c.globalAlpha = k;
      c.textAlign = "left";
      this.font(124);
      c.fillStyle = "#FFA0D1";
      c.fillText("NE VEDEM", 80, H * 0.56);
      c.fillStyle = "#fff";
      c.fillText("VARA VIITOARE", 80, H * 0.56 + 124);
      this.font(36, "ui", 600);
      c.fillStyle = "#FFA4D7";
      c.fillText("Stațiunea NIBIRU • Costinești", 84, H * 0.56 + 200);
    }
    this.font(40, "ui", 600);
    this.tracking(0);
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.fillText(`${this.meta.crew ? this.meta.crew + " · " : ""}${this.meta.dayLabel}`, 84, H * 0.79);
    this.font(36, "ui", 800);
    c.fillStyle = b.hashColor;
    c.fillText(this.edit.hashtags.slice(0, 3).map((h) => "#" + h).join("  "), 84, H * 0.83);
    c.restore();
    if (bp) this.ticker(H - 100, 70, lt, "SEE YOU IN 2027   ▼   MADE WITH BEACH, PLEASE!", 150);
    else this.pill(84, H - 150, "made with NIBIRU  →", "#111", "#fff", 30, "left", 700);
    const fade = clamp01((lt - (dur - 0.5)) / 0.5);
    if (fade > 0) {
      c.fillStyle = `rgba(0,0,0,${fade})`;
      c.fillRect(0, 0, W, H);
    }
  }

  /* ───────────── cuts ───────────── */
  private transition(i: number, t: number) {
    const s = this.segs[i];
    const lt = t - s.start;
    const c = this.ctx, b = this.b;
    if (s.effect === "flash" && lt < 0.38) {
      const k = 1 - lt / 0.38;
      c.save();
      c.globalCompositeOperation = "screen";
      if (this.meta.fest === "nb") {
        // a pink film-burn rather than a white flash
        const g = c.createRadialGradient(W * 0.3, H * 0.35, 0, W * 0.3, H * 0.35, H);
        g.addColorStop(0, `rgba(255,240,248,${k})`);
        g.addColorStop(0.4, `rgba(255,147,217,${k * 0.9})`);
        g.addColorStop(1, `rgba(110,160,255,${k * 0.4})`);
        c.fillStyle = g;
      } else c.fillStyle = `rgba(255,255,255,${k * 0.95})`;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    if (s.effect === "strobe" && lt < this.beat * 2) {
      const step = Math.floor(lt / (this.beat / 4));
      if (step % 2 === 0) {
        c.save();
        c.globalCompositeOperation = "difference";
        c.fillStyle = b.accent;
        c.globalAlpha = 0.8 * (1 - lt / (this.beat * 2));
        c.fillRect(0, 0, W, H);
        c.restore();
      }
    }
    if (s.effect === "glitch" && lt < 0.42) {
      const seed = Math.floor(lt * 30) + i * 13;
      c.save();
      for (let k = 0; k < 10; k++) {
        const y = hash(seed + k) * H, h = 24 + hash(seed + k + 50) * 150;
        const off = (hash(seed + k + 99) - 0.5) * 180;
        try {
          c.drawImage(c.canvas, 0, y, W, h, off, y, W, h);
        } catch {
          /* ignore */
        }
        c.globalCompositeOperation = "screen";
        c.fillStyle = k % 2 ? `rgba(${b.accentRGB},0.35)` : this.meta.fest === "bp" ? "rgba(226,76,248,0.35)" : "rgba(110,160,255,0.35)";
        c.fillRect(0, y, W, h * 0.3);
        c.globalCompositeOperation = "source-over";
      }
      c.restore();
    }
    // the drop: a shockwave ring and a hit of the accent colour
    if (s.role === "drop" && lt < 0.6) {
      const k = easeOut(lt / 0.6);
      c.save();
      c.globalCompositeOperation = "screen";
      c.strokeStyle = b.accent;
      c.globalAlpha = 1 - k;
      c.lineWidth = 70 * (1 - k) + 4;
      c.beginPath();
      c.arc(W / 2, H * 0.48, 60 + k * H, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  /* ───────────── Artist Cut ───────────── */
  private get accent() {
    return this.meta.artist?.color || this.b.accent;
  }
  private festName() {
    return this.meta.fest === "bp" ? "BEACH, PLEASE! 2026" : "NIBIRU 2026";
  }

  /** "Filmed by a verified fan": every clip came in through a wristband, so the reel says so. */
  private verifiedBadge() {
    const c = this.ctx;
    c.save();
    this.font(26, "ui", 800);
    this.tracking(2);
    const text = `VERIFIED FAN · ${this.festName()}`;
    const tw = c.measureText(text).width;
    const w = tw + 92, h = 54, x = W - 56 - w, y = 236;
    c.fillStyle = "rgba(0,0,0,0.62)";
    c.beginPath();
    c.roundRect(x, y, w, h, h / 2);
    c.fill();
    c.fillStyle = this.b.accent;
    c.beginPath();
    c.arc(x + 32, y + h / 2, 14, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#000";
    c.lineWidth = 4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x + 25, y + h / 2);
    c.lineTo(x + 30, y + h / 2 + 6);
    c.lineTo(x + 40, y + h / 2 - 6);
    c.stroke();
    c.fillStyle = "#fff";
    c.textBaseline = "middle";
    c.fillText(text, x + 56, y + h / 2 + 1);
    c.restore();
  }

  private artistChrome(t: number, s: Seg) {
    const c = this.ctx, k = this.meta.artist;
    if (this.meta.fest === "bp") this.logoBP(60, 96, 112);
    else this.logoNB(64, 132, 42);
    // the sound pill, as TikTok shows the track under a video
    if (k?.song) {
      c.save();
      this.font(34, "ui", 700);
      const text = `♪  ${k.name} · ${k.song}`;
      const max = W - 160;
      let tw = c.measureText(text).width;
      let shown = text;
      if (tw > max) {
        while (shown.length > 8 && c.measureText(shown + "…").width > max) shown = shown.slice(0, -1);
        shown += "…";
        tw = c.measureText(shown).width;
      }
      c.fillStyle = "rgba(0,0,0,0.55)";
      c.beginPath();
      c.roundRect(56, H - 196, tw + 56, 70, 35);
      c.fill();
      c.fillStyle = "#fff";
      c.textBaseline = "middle";
      c.fillText(shown, 84, H - 160);
      c.restore();
    }
    if (k?.format === "split" && s.layout === "split") {
      c.save();
      this.font(30, "ui", 800);
      this.tracking(3);
      c.fillStyle = "rgba(0,0,0,0.6)";
      c.beginPath();
      c.roundRect(56, H / 2 - 86, 220, 56, 28);
      c.roundRect(56, H / 2 + 34, 270, 56, 28);
      c.fill();
      c.fillStyle = "#fff";
      c.textBaseline = "middle";
      c.fillText("ON STAGE", 84, H / 2 - 57);
      c.fillText("IN THE CROWD", 84, H / 2 + 63);
      c.restore();
    }
    void t;
  }

  /** The caption an Artist Cut shows on a shot, or null when the lyric (drawn here) replaces it. */
  private artistCaption(s: Seg, t: number): string | null {
    const k = this.meta.artist;
    if (!k) return s.caption;
    if (k.format === "lyrics" && k.lyrics?.length) {
      this.lyric(t);
      return null;
    }
    if (k.format === "beforeafter") return t < this.dropAt ? "BEFORE THE DROP" : "AFTER THE DROP";
    if (k.format === "louder") return s.role === "drop" || s.role === "peak" ? "SING IT" : s.caption;
    return s.caption;
  }

  /** Karaoke: the line of the official lyrics at this moment of the song, filling in the accent colour as it is sung. */
  private lyric(t: number) {
    const k = this.meta.artist;
    if (!k?.lyrics) return;
    const l = lineAt(k.lyrics, (this.song?.offset ?? 0) + t);
    if (!l) return;
    const c = this.ctx;
    const words = l.text.toUpperCase().split(/\s+/);
    let size = this.meta.fest === "bp" ? 120 : 84;
    this.font(size);
    // wrap into at most 3 lines of 900 px
    const wrap = () => {
      const out: string[] = [];
      let cur = "";
      for (const w of words) {
        const next = cur ? cur + " " + w : w;
        if (c.measureText(next).width > 900 && cur) {
          out.push(cur);
          cur = w;
        } else cur = next;
      }
      if (cur) out.push(cur);
      return out;
    };
    let lines = wrap();
    while (lines.length > 3 && size > 50) {
      size -= 8;
      this.font(size);
      lines = wrap();
    }
    const lh = size * 1.05;
    const y0 = H * 0.66 - ((lines.length - 1) * lh) / 2;
    const total = lines.reduce((a, x) => a + x.length, 0);
    let done = l.progress * total;
    const appear = easeOut(l.since / 0.25);
    c.save();
    c.globalAlpha = appear;
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach((line, i) => {
      const y = y0 + i * lh + (1 - appear) * 30;
      const tw = c.measureText(line).width;
      c.shadowColor = "rgba(0,0,0,0.6)";
      c.shadowBlur = 30;
      c.fillStyle = "rgba(255,255,255,0.55)";
      c.fillText(line, W / 2, y);
      c.shadowBlur = 0;
      const k2 = Math.max(0, Math.min(1, done / line.length));
      done -= line.length;
      if (k2 > 0) {
        c.save();
        c.beginPath();
        c.rect(W / 2 - tw / 2 - 10, y - lh, (tw + 20) * k2, lh * 2);
        c.clip();
        c.fillStyle = this.accent;
        c.fillText(line, W / 2, y);
        c.restore();
      }
    });
    c.restore();
  }

  /** The opening: the artist, the song, the place, and the format's line. */
  private artistTitle(lt: number) {
    const c = this.ctx, k = this.meta.artist;
    if (!k) return this.title(lt);
    const inK = easeOut(lt / 0.5);
    const out = clamp01((lt - 2.5) / 0.35);
    if (out >= 1) return;
    const a = inK * (1 - out);
    c.save();
    c.globalAlpha = a;
    const shade = c.createLinearGradient(0, H * 0.25, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.8)");
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    const x = 75;
    const song = (k.song ?? "").toUpperCase();
    const formatLine: Record<string, string> = {
      pov: song ? `POV: FRONT LEFT WHEN "${song}" DROPS` : "POV: FRONT LEFT AT THE DROP",
      louder: "THE CROWD SINGS LOUDER THAN THE SPEAKERS",
      beforeafter: "BEFORE THE DROP / AFTER THE DROP",
      split: "ON STAGE / IN THE CROWD",
      lyrics: "SING IT WITH US",
      story: `LIVE AT ${this.festName()}`,
    };
    const fl = formatLine[k.format ?? "story"];
    // kicker
    c.textBaseline = "alphabetic";
    this.font(34, "ui", 800);
    this.tracking(3);
    c.fillStyle = this.accent;
    c.fillText(`LIVE · ${k.stage ? k.stage.toUpperCase() + " · " : ""}${this.festName()}`, x, H - 760);
    // the artist's name, big
    let size = this.meta.fest === "bp" ? 260 : 170;
    this.font(size);
    const name = k.name.toUpperCase();
    const nw = c.measureText(name).width;
    if (nw > 930) size *= 930 / nw;
    this.font(size);
    const nk = easeBack((lt - 0.1) / 0.45);
    c.save();
    c.beginPath();
    c.rect(0, H - 720, W, size * 1.1);
    c.clip();
    c.fillStyle = "#fff";
    c.shadowColor = "rgba(0,0,0,0.5)";
    c.shadowBlur = 40;
    c.fillText(name, x, H - 720 + size * 0.92 + (1 - nk) * size);
    c.restore();
    // the song
    if (song) {
      let ss = this.meta.fest === "bp" ? 110 : 76;
      this.font(ss);
      const sw = c.measureText(song).width;
      if (sw > 930) ss *= 930 / sw;
      this.font(ss);
      const sk = easeBack((lt - 0.25) / 0.45);
      c.save();
      c.globalAlpha = a * clamp01(sk);
      c.fillStyle = this.accent;
      c.fillText(song, x, H - 720 + size + ss * 0.95);
      c.restore();
    }
    // the format line
    this.font(40, "ui", 700);
    this.tracking(1);
    c.fillStyle = "rgba(255,255,255,0.88)";
    c.fillText(fl, x, H - 330);
    c.restore();
  }

  /** The end card: out now (or out on a date, pre-save), and who filmed it. */
  private artistOutro(lt: number) {
    const c = this.ctx, k = this.meta.artist;
    if (!k) return this.outro(lt);
    const dur = this.total - this.outroStart;
    const kk = easeOut(lt / 0.5);
    const last = this.segs[this.segs.length - 1];
    if (last) this.cover(last.shot, FULL, 1.2 + lt * 0.02, last.focusX, last.focusY);
    c.fillStyle = `rgba(0,0,0,${0.55 + 0.3 * kk})`;
    c.fillRect(0, 0, W, H);
    if (this.meta.fest === "bp") this.logoBP(W / 2, 170, 230, kk, "center");
    else this.logoNB(W / 2, 260, 70, kk, "center");
    c.save();
    c.globalAlpha = kk;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    let size = this.meta.fest === "bp" ? 210 : 140;
    this.font(size);
    const name = k.name.toUpperCase();
    const nw = c.measureText(name).width;
    if (nw > 960) size *= 960 / nw;
    this.font(size);
    c.fillStyle = "#fff";
    c.fillText(name, W / 2, H * 0.47);
    if (k.song) {
      let ss = this.meta.fest === "bp" ? 96 : 66;
      this.font(ss);
      const sw = c.measureText(k.song.toUpperCase()).width;
      if (sw > 960) ss *= 960 / sw;
      this.font(ss);
      c.fillStyle = this.accent;
      c.fillText(k.song.toUpperCase(), W / 2, H * 0.47 + ss * 1.1);
    }
    // the release line, as a pill
    const unreleased = k.released === false;
    const release = unreleased ? `OUT ${(k.releaseDate || "SOON").toUpperCase()}` : "OUT NOW";
    const cta = unreleased ? "PRE-SAVE" : (k.linkLabel || "STREAM IT").toUpperCase();
    this.font(48, "ui", 800);
    this.tracking(2);
    const pillText = `${release}  ·  ${cta}  →`;
    const pw = c.measureText(pillText).width + 100;
    const py = H * 0.62;
    const pop = easeBack((lt - 0.35) / 0.4);
    c.save();
    c.translate(W / 2, py);
    c.scale(clamp01(pop), clamp01(pop));
    c.fillStyle = this.accent;
    c.beginPath();
    c.roundRect(-pw / 2, -50, pw, 100, 50);
    c.fill();
    c.fillStyle = "#000";
    c.textBaseline = "middle";
    c.fillText(pillText, 0, 3);
    c.restore();
    // credits
    this.font(36, "ui", 600);
    this.tracking(0);
    c.fillStyle = "rgba(255,255,255,0.85)";
    const fans = (k.fans ?? []).filter(Boolean).slice(0, 4);
    c.fillText(fans.length ? `Filmed by ${fans.map((f) => "@" + f.replace(/^@/, "")).join("  ")}` : "Filmed by the crowd", W / 2, H * 0.72);
    this.font(30, "ui", 700);
    this.tracking(2);
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.fillText(`VERIFIED FANS AT ${this.festName()}`, W / 2, H * 0.76);
    c.restore();
    const fade = clamp01((lt - (dur - 0.5)) / 0.5);
    if (fade > 0) {
      c.fillStyle = `rgba(0,0,0,${fade})`;
      c.fillRect(0, 0, W, H);
    }
  }

  /* ───────────── fan stories: Instagram's own language ───────────── */
  private igFont(size: number, weight = 700) {
    this.ctx.font = `${weight} ${size}px "Inter Tight Variable", "Helvetica Neue", Arial, sans-serif`;
    this.tracking(0);
  }
  private typeFont(size: number) {
    this.ctx.font = `700 ${size}px "Courier New", Courier, monospace`;
    this.tracking(0);
  }
  private igGrad(x: number, w: number) {
    const g = this.ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#833AB4");
    g.addColorStop(0.5, "#FD1D1D");
    g.addColorStop(1, "#FCAF45");
    return g;
  }
  private pop(lt: number, delay = 0) {
    return easeBack((lt - delay) / 0.32);
  }

  /** A sticker: white rounded pill, icon, text in Instagram's gradient (location / mention) or black. */
  private igSticker(cx: number, cy: number, text: string, o: { icon?: "pin" | "at" | "check" | "clock"; rot?: number; size?: number; k?: number; gradient?: boolean } = {}) {
    const c = this.ctx, size = o.size ?? 44, k = o.k ?? 1;
    if (k <= 0) return;
    c.save();
    c.translate(cx, cy);
    c.rotate(o.rot ?? 0);
    c.scale(k, k);
    this.igFont(size, 800);
    const label = text.toUpperCase();
    const tw = c.measureText(label).width;
    const pad = size * 0.55, icon = o.icon ? size * 1.05 : 0;
    const w = tw + pad * 2 + icon, h = size * 1.9;
    c.shadowColor = "rgba(0,0,0,0.28)";
    c.shadowBlur = 24;
    c.shadowOffsetY = 6;
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, size * 0.45);
    c.fill();
    c.shadowColor = "transparent";
    const ink = o.gradient === false ? "#111" : this.igGrad(-w / 2, w);
    c.fillStyle = ink;
    c.strokeStyle = ink;
    const ix = -w / 2 + pad + size * 0.35;
    if (o.icon === "pin") {
      c.beginPath();
      c.arc(ix, -size * 0.12, size * 0.3, Math.PI, 0);
      c.lineTo(ix, size * 0.45);
      c.closePath();
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(ix, -size * 0.12, size * 0.11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
    } else if (o.icon === "at") {
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.fillText("@", ix, size * 0.04);
    } else if (o.icon === "check") {
      c.fillStyle = "#16C060";
      c.beginPath();
      c.arc(ix, 0, size * 0.36, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = size * 0.1;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(ix - size * 0.16, 0);
      c.lineTo(ix - size * 0.03, size * 0.13);
      c.lineTo(ix + size * 0.18, -size * 0.13);
      c.stroke();
      c.fillStyle = "#111";
    } else if (o.icon === "clock") {
      c.lineWidth = size * 0.08;
      c.beginPath();
      c.arc(ix, 0, size * 0.3, 0, Math.PI * 2);
      c.moveTo(ix, 0);
      c.lineTo(ix, -size * 0.18);
      c.moveTo(ix, 0);
      c.lineTo(ix + size * 0.14, 0);
      c.stroke();
    }
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText(label, -w / 2 + pad + icon, size * 0.05);
    c.restore();
  }

  /** Instagram's "Classic" text with its background: one rounded box per line, centred, lowercase as typed. */
  private highlight(text: string, cx: number, cy: number, o: { size?: number; dark?: boolean; type?: boolean; k?: number; rot?: number } = {}) {
    const c = this.ctx, size = o.size ?? 58, k = o.k ?? 1;
    if (!text || k <= 0) return;
    if (o.type) this.typeFont(size);
    else this.igFont(size, 700);
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? cur + " " + w : w;
      if (c.measureText(next).width > 860 && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    const lh = size * 1.32;
    c.save();
    c.translate(cx, cy);
    c.rotate(o.rot ?? 0);
    c.scale(k, k);
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach((l, i) => {
      const y = (i - (lines.length - 1) / 2) * lh;
      const tw = c.measureText(l).width;
      c.fillStyle = o.dark ? "rgba(0,0,0,0.72)" : "#fff";
      c.beginPath();
      c.roundRect(-tw / 2 - size * 0.32, y - lh / 2 + 2, tw + size * 0.64, lh - 4, size * 0.28);
      c.fill();
      c.fillStyle = o.dark ? "#fff" : "#111";
      c.fillText(l, 0, y + size * 0.04);
    });
    c.restore();
  }

  /** Instagram's time sticker: big digits in a frosted box. */
  private timeSticker(x: number, y: number, time: string, k = 1) {
    const c = this.ctx;
    if (k <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.rotate(-0.04);
    this.igFont(92, 800);
    const tw = c.measureText(time).width;
    c.fillStyle = "rgba(255,255,255,0.22)";
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(0, 0, tw + 64, 132, 28);
    c.fill();
    c.stroke();
    c.fillStyle = "#fff";
    c.shadowColor = "rgba(0,0,0,0.35)";
    c.shadowBlur = 10;
    c.textBaseline = "middle";
    c.fillText(time, 32, 70);
    c.restore();
  }

  /** The music sticker: the song that was playing, as Instagram shows it. */
  private musicSticker(cx: number, cy: number, title: string, artist: string, art?: Shot, k = 1) {
    const c = this.ctx;
    if (k <= 0) return;
    const w = 640, h = 168;
    c.save();
    c.translate(cx, cy);
    c.scale(k, k);
    c.shadowColor = "rgba(0,0,0,0.3)";
    c.shadowBlur = 26;
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 28);
    c.fill();
    c.shadowColor = "transparent";
    const ax = -w / 2 + 18, ay = -h / 2 + 18, as = h - 36;
    c.save();
    c.beginPath();
    c.roundRect(ax, ay, as, as, 14);
    c.clip();
    if (art) {
      const [sw, sh] = this.src(art);
      const kk = Math.max(as / sw, as / sh);
      try {
        c.drawImage(art.el, ax + (as - sw * kk) / 2, ay + (as - sh * kk) / 2, sw * kk, sh * kk);
      } catch {
        /* not ready */
      }
    } else {
      c.fillStyle = this.igGrad(ax, as);
      c.fillRect(ax, ay, as, as);
    }
    c.restore();
    this.igFont(40, 800);
    c.fillStyle = "#111";
    c.textBaseline = "middle";
    const tx = ax + as + 24, maxW = w / 2 - tx - 70;
    const fit = (t: string) => {
      let x = t;
      while (x.length > 4 && c.measureText(x).width > maxW) x = x.slice(0, -2);
      return x === t ? t : x + "…";
    };
    c.fillText(fit(title), tx, -18);
    this.igFont(32, 600);
    c.fillStyle = "#6B6B6B";
    c.fillText(fit(artist), tx, 30);
    // equaliser bars
    c.fillStyle = "#111";
    for (let i = 0; i < 4; i++) {
      const bh = 18 + 26 * Math.abs(Math.sin(this.lastT * 6 + i * 1.3));
      c.fillRect(w / 2 - 66 + i * 12, -bh / 2, 7, bh);
    }
    c.restore();
  }

  /** The countdown sticker, to next year's edition. */
  private countdownSticker(cx: number, cy: number, title: string, days: number, k = 1) {
    const c = this.ctx;
    if (k <= 0) return;
    const w = 620, h = 250;
    c.save();
    c.translate(cx, cy);
    c.rotate(0.03);
    c.scale(k, k);
    c.shadowColor = "rgba(0,0,0,0.3)";
    c.shadowBlur = 26;
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 32);
    c.fill();
    c.shadowColor = "transparent";
    c.textAlign = "center";
    c.textBaseline = "middle";
    this.igFont(36, 800);
    c.fillStyle = "#111";
    c.fillText(title.toUpperCase(), 0, -68);
    this.igFont(104, 800);
    c.fillStyle = this.igGrad(-200, 400);
    c.fillText(String(days), 0, 12);
    this.igFont(30, 700);
    c.fillStyle = "#8E8E8E";
    c.fillText(this.meta.fan?.lang === "ro" ? "ZILE" : "DAYS", 0, 86);
    c.restore();
  }

  /** The poll sticker. */
  private pollSticker(cx: number, cy: number, q: string, a: string, b: string, k = 1) {
    const c = this.ctx;
    if (k <= 0) return;
    const w = 760, h = 330;
    c.save();
    c.translate(cx, cy);
    c.scale(k, k);
    c.shadowColor = "rgba(0,0,0,0.3)";
    c.shadowBlur = 26;
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 34);
    c.fill();
    c.shadowColor = "transparent";
    c.textAlign = "center";
    c.textBaseline = "middle";
    this.igFont(46, 800);
    c.fillStyle = "#111";
    c.fillText(q, 0, -96);
    [a, b].forEach((o, i) => {
      const y = -10 + i * 104;
      c.fillStyle = "#EFEFEF";
      c.beginPath();
      c.roundRect(-w / 2 + 36, y - 40, w - 72, 80, 40);
      c.fill();
      this.igFont(38, 700);
      c.fillStyle = this.igGrad(-200, 400);
      c.fillText(o.length > 26 ? o.slice(0, 25) + "…" : o, 0, y + 2);
    });
    c.restore();
  }

  /** The wristband, small: the only festival mark on a fan story. */
  private wristband(x: number, y: number) {
    const c = this.ctx, f = this.meta.fan;
    c.save();
    c.translate(x, y);
    c.rotate(-0.08);
    c.fillStyle = "rgba(0,0,0,0.55)";
    c.beginPath();
    c.roundRect(0, 0, 300, 84, 42);
    c.fill();
    if (this.meta.fest === "bp") this.logoBP(18, 10, 64);
    else this.logoNB(22, 42, 22);
    this.igFont(28, 700);
    c.fillStyle = "#fff";
    c.textBaseline = "middle";
    c.fillText(f ? (f.lang === "ro" ? `ziua ${f.day}` : `night ${f.day}`) : "", this.meta.fest === "bp" ? 118 : 160, 44);
    c.restore();
  }

  /** The receipt of the sets you saw (My line-up). */
  private receipt(cx: number, top: number, k: number, total = false) {
    const c = this.ctx, f = this.meta.fan;
    if (!f || k <= 0) return;
    const sets = f.sets.slice(0, 7);
    const w = 760, rowH = 74, h = 250 + sets.length * rowH + (total ? 110 : 30);
    c.save();
    c.translate(cx, top + (1 - k) * 200);
    c.rotate(-0.025);
    c.shadowColor = "rgba(0,0,0,0.45)";
    c.shadowBlur = 40;
    c.fillStyle = "#F4F1EA";
    c.beginPath();
    c.moveTo(-w / 2, 0);
    c.lineTo(w / 2, 0);
    c.lineTo(w / 2, h);
    for (let x = w / 2; x > -w / 2; x -= 40) c.lineTo(x - 20, h - 16), c.lineTo(x - 40, h);
    c.closePath();
    c.fill();
    c.shadowColor = "transparent";
    c.fillStyle = "#111";
    c.textBaseline = "middle";
    this.typeFont(44);
    c.textAlign = "center";
    c.fillText(f.lang === "ro" ? "SETURILE MELE" : "MY LINE-UP", 0, 70);
    this.typeFont(30);
    c.fillText(`${f.dayName.toUpperCase()} · ${f.place.toUpperCase()}`, 0, 122);
    c.fillText("- - - - - - - - - - - - - - - - - - - -", 0, 168);
    c.textAlign = "left";
    sets.forEach((st, i) => {
      const y = 220 + i * rowH;
      const show = clamp01(k * (sets.length + 1) - i);
      c.globalAlpha = show;
      this.typeFont(34);
      c.fillText(st.time, -w / 2 + 44, y);
      const name = st.artist.length > 18 ? st.artist.slice(0, 17) + "…" : st.artist;
      c.fillText(name.toLowerCase(), -w / 2 + 180, y);
      c.textAlign = "right";
      c.fillText("✓", w / 2 - 44, y);
      c.textAlign = "left";
      c.globalAlpha = 1;
    });
    if (total) {
      this.typeFont(30);
      c.textAlign = "center";
      const y = 220 + sets.length * rowH;
      c.fillText("- - - - - - - - - - - - - - - - - - - -", 0, y - 10);
      this.typeFont(36);
      c.fillText(f.lang === "ro" ? `TOTAL: ${f.stats.sets} SETURI · ${f.stats.hours} ORE` : `TOTAL: ${f.stats.sets} SETS · ${f.stats.hours} HOURS`, 0, y + 40);
    }
    c.restore();
  }

  /** My night in numbers. */
  private statsCard(cx: number, cy: number, k: number) {
    const c = this.ctx, f = this.meta.fan;
    if (!f || k <= 0) return;
    const ro = f.lang === "ro";
    const rows: [string, string][] = [
      [String(f.stats.sets), ro ? "seturi văzute" : f.stats.sets === 1 ? "set seen" : "sets seen"],
      [`${f.stats.hours}h`, ro ? "în picioare" : "on my feet"],
      [String(f.stats.friends), ro ? "oameni noi" : f.stats.friends === 1 ? "new friend" : "new friends"],
    ];
    const w = 700, h = 140 + rows.length * 130;
    c.save();
    c.translate(cx, cy);
    c.scale(k, k);
    c.rotate(-0.02);
    c.shadowColor = "rgba(0,0,0,0.35)";
    c.shadowBlur = 30;
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 36);
    c.fill();
    c.shadowColor = "transparent";
    c.textBaseline = "middle";
    this.igFont(40, 800);
    c.fillStyle = "#111";
    c.textAlign = "center";
    c.fillText(ro ? "noaptea mea în cifre" : "my night in numbers", 0, -h / 2 + 70);
    rows.forEach(([n, l], i) => {
      const y = -h / 2 + 175 + i * 130;
      this.igFont(92, 800);
      c.textAlign = "right";
      c.fillStyle = this.igGrad(-300, 260);
      c.fillText(n, -60, y);
      this.igFont(44, 600);
      c.textAlign = "left";
      c.fillStyle = "#111";
      c.fillText(l, -20, y + 4);
    });
    c.restore();
  }

  private lastT = 0;

  /** A fan story frame: the shot as filmed (light grade, no festival chrome), Instagram text and stickers on top. */
  private drawFan(t: number) {
    const c = this.main;
    this.ctx = c;
    this.lastT = t;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, H);
    const f = this.meta.fan, id = this.template.id;
    if (!this.segs.length || !f) return;
    if (t >= this.outroStart) return this.fanEnd(t - this.outroStart);
    const i = this.segAt(t), s = this.segs[i], lt = t - s.start;
    const p = clamp01(lt / s.dur);
    if (id === "dump") {
      // a polaroid on its own blurred copy, at a slight angle, each shot landing on top
      this.backdrop(s.shot, 0.35);
      const rot = (hash(i * 7.1) - 0.5) * 0.16;
      const k = easeBack(lt / 0.22);
      c.save();
      c.translate(W / 2 + (hash(i * 3.3) - 0.5) * 80, H * 0.46);
      c.rotate(rot);
      c.scale(0.86 + 0.14 * k, 0.86 + 0.14 * k);
      const pw = 860, ph = 1150;
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 50;
      c.fillStyle = "#fff";
      c.fillRect(-pw / 2 - 30, -ph / 2 - 30, pw + 60, ph + 170);
      c.shadowColor = "transparent";
      c.translate(-W / 2, -H * 0.46);
      this.cover(s.shot, { x: W / 2 - pw / 2, y: H * 0.46 - ph / 2, w: pw, h: ph }, 1.02, s.focusX, s.focusY);
      c.restore();
      const time = f.times.get(s.shot.id);
      if (time) {
        c.save();
        c.translate(W / 2 + (hash(i * 3.3) - 0.5) * 80, H * 0.46);
        c.rotate(rot);
        this.typeFont(40);
        c.fillStyle = "#333";
        c.textAlign = "center";
        c.fillText(`${time} · ${(f.artists.get(s.shot.id) ?? f.place).toLowerCase()}`, 0, 1150 / 2 + 80);
        c.restore();
      }
    } else {
      this.cover(s.shot, FULL, 1.03 + 0.07 * easeIO(p), 0.5 + (s.focusX - 0.5) * 0.6, 0.5 + (s.focusY - 0.5) * 0.6, (i % 2 ? -1 : 1) * 18 * (p - 0.5));
      this.contrast(0.1);
      // the soft top and bottom shade Instagram's own UI sits on
      const top = c.createLinearGradient(0, 0, 0, 360);
      top.addColorStop(0, "rgba(0,0,0,0.38)");
      top.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = top;
      c.fillRect(0, 0, W, 360);
      const bot = c.createLinearGradient(0, H - 620, 0, H);
      bot.addColorStop(0, "rgba(0,0,0,0)");
      bot.addColorStop(1, "rgba(0,0,0,0.45)");
      c.fillStyle = bot;
      c.fillRect(0, H - 620, W, 620);
    }

    const opener = i === 0 && lt < 3.2;
    const time = f.times.get(s.shot.id), artist = f.artists.get(s.shot.id);
    if (id === "recap") {
      if (time) this.timeSticker(70, 250, time, this.pop(lt, 0.05));
      if (artist) this.igSticker(70 + 230, 470, artist, { icon: "at", k: this.pop(lt, 0.15), size: 36, rot: -0.03 });
      if (opener) {
        this.igSticker(W / 2, H * 0.36, f.place, { icon: "pin", k: this.pop(lt, 0.1), rot: 0.04 });
        this.highlight(f.opener, W / 2, H * 0.5, { size: 64, k: this.pop(lt, 0.3) });
      } else this.highlight(s.caption, W / 2, H * 0.72, { size: 56, k: this.pop(lt, 0.1) });
      if (f.song && s.role === "drop") this.musicSticker(W / 2, H - 330, f.song.title, f.song.artist, s.shot, this.pop(lt, 0.25));
      if (i === 0) this.wristband(W - 360, 160);
    } else if (id === "mysets") {
      if (opener) {
        c.fillStyle = `rgba(0,0,0,${0.5 * clamp01(lt / 0.3)})`;
        c.fillRect(0, 0, W, H);
        this.receipt(W / 2, 330, clamp01(lt / 1.2));
      } else {
        const st = f.sets.find((x) => x.artist === artist);
        if (artist) this.igSticker(W / 2, 300, `${artist} · ${st?.time ?? time ?? ""}`, { icon: "check", k: this.pop(lt, 0.05), gradient: false, rot: -0.02 });
        this.highlight(s.caption, W / 2, H * 0.72, { size: 54, type: true, k: this.pop(lt, 0.15) });
      }
    } else if (id === "crew") {
      const members = f.members.length ? f.members : [f.name];
      if (opener) {
        c.fillStyle = "rgba(0,0,0,0.3)";
        c.fillRect(0, 0, W, H);
        this.igFont(118, 900);
        c.save();
        c.textAlign = "center";
        c.fillStyle = "#fff";
        c.shadowColor = "rgba(0,0,0,0.4)";
        c.shadowBlur = 30;
        const k = this.pop(lt, 0.05);
        c.translate(W / 2, H * 0.38);
        c.scale(k, k);
        c.fillText((f.crew ?? f.name).toUpperCase(), 0, 0);
        c.restore();
        members.slice(0, 5).forEach((m, j) => {
          const ang = (j / Math.max(1, Math.min(5, members.length))) * Math.PI * 2;
          this.igSticker(W / 2 + Math.cos(ang) * 300, H * 0.55 + Math.sin(ang) * 210, m, { icon: "at", k: this.pop(lt, 0.3 + j * 0.12), rot: (hash(j) - 0.5) * 0.2, size: 40 });
        });
      } else {
        const m = members[i % members.length];
        this.igSticker(W * (i % 2 ? 0.66 : 0.34), H * 0.3, m, { icon: "at", k: this.pop(lt, 0.1), rot: (i % 2 ? 0.06 : -0.06), size: 42 });
        this.highlight(s.caption, W / 2, H * 0.72, { size: 56, dark: true, k: this.pop(lt, 0.15) });
      }
    } else if (id === "dump") {
      if (opener) {
        this.highlight(f.opener, W / 2, 270, { size: 60, type: true, k: this.pop(lt, 0.1), rot: -0.03 });
        this.igSticker(W / 2, H - 260, f.place, { icon: "pin", k: this.pop(lt, 0.3), size: 38 });
      }
    }
    // a little film grain, like a phone at night
    c.save();
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = 0.06;
    const gx = Math.floor(hash(Math.floor(t * 24)) * 256), gy = Math.floor(hash(Math.floor(t * 24) + 7) * 256);
    c.fillStyle = c.createPattern(grain(), "repeat")!;
    c.translate(-gx, -gy);
    c.fillRect(0, 0, W + 256, H + 256);
    c.restore();
  }

  /** The last frame of a fan story: numbers, the receipt or a poll, and a countdown to next year. */
  private fanEnd(lt: number) {
    const c = this.ctx, f = this.meta.fan!, id = this.template.id;
    const last = this.segs[this.segs.length - 1];
    if (last) this.backdrop(last.shot, 0.45);
    if (id === "mysets") this.receipt(W / 2, 260, clamp01(lt / 0.8), true);
    else if (id === "crew") {
      const [a, b] = f.poll ?? (f.lang === "ro" ? ["seara asta", "mâine seară"] : ["tonight", "tomorrow"]);
      this.pollSticker(W / 2, H * 0.4, f.lang === "ro" ? "cel mai tare set?" : "best set tonight?", a, b, this.pop(lt, 0.05));
      (f.members.length ? f.members : [f.name]).slice(0, 3).forEach((m, j) => this.igSticker(W / 2 + (j - 1) * 300, H * 0.6, m, { icon: "at", k: this.pop(lt, 0.3 + j * 0.1), rot: (j - 1) * 0.06, size: 34 }));
    } else this.statsCard(W / 2, H * 0.42, this.pop(lt, 0.05));
    this.countdownSticker(W / 2, H * 0.78, f.nextName, f.countdownDays, this.pop(lt, 0.45));
    this.wristband(70, 150);
    const dur = this.total - this.outroStart;
    const fade = clamp01((lt - (dur - 0.4)) / 0.4);
    if (fade > 0) {
      c.fillStyle = `rgba(0,0,0,${fade})`;
      c.fillRect(0, 0, W, H);
    }
  }

  /* Draws the frame at time t. */
  draw(t: number) {
    if (this.template.side === "fan") return this.drawFan(t);
    const c = this.main;
    this.ctx = c;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = this.b.bg;
    c.fillRect(0, 0, W, H);
    if (!this.segs.length) return;

    if (t >= this.outroStart) {
      if (this.template.id === "artist") this.artistOutro(t - this.outroStart);
      else this.outro(t - this.outroStart);
    } else {
      const i = this.segAt(t);
      const s = this.segs[i];
      const lt = t - s.start;
      // a hit of camera shake on the drop
      const shake = s.role === "drop" ? Math.max(0, 1 - lt / 0.45) : 0;
      c.save();
      if (shake > 0) c.translate((hash(Math.floor(t * 60)) - 0.5) * 46 * shake, (hash(Math.floor(t * 60) + 5) - 0.5) * 46 * shake);
      if (this.template.id === "thermal" && s.role === "drop" && lt < 0.5) {
        // Night Vision: the drop burns from thermal green into full colour
        this.drawShot(i, t);
        const L = this.toLayer(i, t, true);
        const r = easeOut(lt / 0.5) * H * 1.15;
        c.save();
        c.beginPath();
        c.rect(0, 0, W, H);
        c.arc(W / 2, H * 0.48, r, 0, Math.PI * 2);
        c.clip("evenodd");
        c.drawImage(L, 0, 0);
        c.restore();
      } else if (this.template.id === "drop" && s.role === "drop" && lt < 0.4) {
        // NIBIRU Drop: the frame opens to full bleed
        const k = easeIO(lt / 0.4);
        const r: Rect = { x: lerp(60, 0, k), y: lerp(300, 0, k), w: lerp(960, W, k), h: lerp(1250, H, k) };
        c.fillStyle = "#000";
        c.fillRect(0, 0, W, H);
        const { scale, fx, fy } = this.kb(s, t);
        this.nbFrame(s.shot, r, lerp(48, 0, k), scale, fx, fy, 0, 1);
      } else if (s.effect === "whip" && lt < 0.3 && i > 0) {
        const k = easeIO(lt / 0.3);
        const prev = this.toLayer(i - 1, t);
        c.drawImage(prev, -W * k * 1.1, 0);
        const cur = this.toLayer(i, t);
        for (let g = 3; g >= 0; g--) {
          c.globalAlpha = g === 0 ? 1 : 0.22;
          c.drawImage(cur, W * (1 - k) * 1.1 + g * 46 * (1 - k), 0);
        }
        c.globalAlpha = 1;
      } else if (s.effect === "slow-zoom" && lt < 0.5 && i > 0) {
        this.drawShot(i - 1, t);
        const cur = this.toLayer(i, t);
        c.globalAlpha = easeIO(lt / 0.5);
        c.drawImage(cur, 0, 0);
        c.globalAlpha = 1;
      } else {
        this.drawShot(i, t);
      }
      this.grade(t, s);
      c.restore();
      // the breath before the drop: everything tightens and darkens for one beat
      if (t < this.dropAt && t > this.dropAt - this.beat) {
        const k = (t - (this.dropAt - this.beat)) / this.beat;
        c.fillStyle = `rgba(0,0,0,${0.55 * k})`;
        c.fillRect(0, 0, W, H);
      }
      this.chrome(t, s);
      if (this.meta.verified) this.verifiedBadge();
      this.transition(i, t);
      if (i === 0 && lt < 2.85) (this.template.id === "artist" ? this.artistTitle(lt) : this.title(lt));
      else this.caption(s, i === 0 ? lt - 2.7 : lt, t);
    }
    // film grain on everything
    c.save();
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = this.template.id === "vhs" ? 0.22 : this.meta.fest === "bp" ? 0.12 : 0.07;
    const gx = Math.floor(hash(Math.floor(t * 24)) * 256), gy = Math.floor(hash(Math.floor(t * 24) + 7) * 256);
    c.fillStyle = c.createPattern(grain(), "repeat")!;
    c.translate(-gx, -gy);
    c.fillRect(0, 0, W + 256, H + 256);
    c.restore();
  }
}
