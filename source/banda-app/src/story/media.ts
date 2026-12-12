/* Loads the user's photos and videos on the phone, measures them (sharpness, light, colour, where the subject is)
   and makes the small stills the AI director looks at. Nothing but those stills ever leaves the device. */

export type Shot = {
  id: string;
  kind: "photo" | "video";
  url: string;
  el: HTMLImageElement | HTMLVideoElement;
  w: number;
  h: number;
  durationS?: number;
  takenAt?: string;
  thumb: string; // data URL, small, for the UI
  still: string; // base64 jpeg (no prefix), max 512 px, for the AI
  stats: { brightness: number; saturation: number; sharpness: number; contrast: number; focusX: number; focusY: number; warmth: number };
  demo?: boolean;
  label?: string;
  /** the original file, kept so a fan can send it to the artist */
  file?: Blob;
  /** when it was taken (ms since epoch), for matching it to the set that was playing */
  takenMs?: number;
};

let n = 0;
const uid = () => `s${Date.now().toString(36)}${(n++).toString(36)}`;

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("image failed"));
    i.src = url;
  });
}

function loadVideo(url: string) {
  return new Promise<HTMLVideoElement>((res, rej) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "");
    v.preload = "auto";
    v.crossOrigin = "anonymous";
    const fail = () => rej(new Error("video failed"));
    v.onerror = fail;
    v.onloadeddata = () => res(v);
    v.src = url;
    v.load();
  });
}

function seek(v: HTMLVideoElement, t: number) {
  return new Promise<void>((res) => {
    const done = () => (v.removeEventListener("seeked", done), res());
    v.addEventListener("seeked", done);
    v.currentTime = Math.max(0, Math.min(t, (v.duration || 1) - 0.05));
    setTimeout(done, 1500);
  });
}

function measure(src: CanvasImageSource, w: number, h: number) {
  const S = 64;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(src, 0, 0, w, h, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data;
  const lum = new Float32Array(S * S);
  let sumL = 0, sumS = 0, sumL2 = 0, warm = 0;
  const grid = new Float32Array(64);
  for (let i = 0; i < S * S; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const s = mx === 0 ? 0 : (mx - mn) / mx;
    lum[i] = l;
    sumL += l;
    sumL2 += l * l;
    sumS += s;
    warm += r - b;
    const gx = Math.floor((i % S) / 8), gy = Math.floor(i / S / 8);
    grid[gy * 8 + gx] += l * 0.6 + s * mx;
  }
  let lap = 0;
  for (let y = 1; y < S - 1; y++)
    for (let xx = 1; xx < S - 1; xx++) {
      const i = y * S + xx;
      const v = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - S] - lum[i + S];
      lap += v * v;
    }
  const N = S * S;
  const mean = sumL / N;
  let best = 0, bi = 27;
  for (let i = 0; i < 64; i++) {
    // prefer the centre a little (people frame the subject near it)
    const gx = i % 8, gy = Math.floor(i / 8);
    const centre = 1 - (Math.abs(gx - 3.5) + Math.abs(gy - 3.5)) / 14;
    const v = grid[i] * (0.7 + 0.3 * centre);
    if (v > best) (best = v), (bi = i);
  }
  return {
    brightness: mean,
    saturation: sumS / N,
    sharpness: Math.min(1, (lap / ((S - 2) * (S - 2))) * 40),
    contrast: Math.sqrt(Math.max(0, sumL2 / N - mean * mean)) * 3,
    focusX: ((bi % 8) + 0.5) / 8,
    focusY: (Math.floor(bi / 8) + 0.5) / 8,
    warmth: warm / N,
  };
}

function stills(src: CanvasImageSource, w: number, h: number) {
  const make = (max: number, q: number) => {
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", q);
  };
  const ai = make(512, 0.72);
  return { thumb: make(360, 0.8), still: ai.slice(ai.indexOf(",") + 1) };
}

export async function shotFromFile(file: File): Promise<Shot | null> {
  const url = URL.createObjectURL(file);
  const takenAt = file.lastModified ? new Date(file.lastModified).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : undefined;
  try {
    if (file.type.startsWith("video/")) {
      const v = await loadVideo(url);
      const dur = isFinite(v.duration) ? v.duration : 5;
      await seek(v, dur / 2);
      const w = v.videoWidth, h = v.videoHeight;
      const st = stills(v, w, h);
      return { id: uid(), kind: "video", url, el: v, w, h, durationS: dur, takenAt, takenMs: file.lastModified || undefined, file, ...st, stats: measure(v, w, h) };
    }
    const img = await loadImage(url);
    const w = img.naturalWidth, h = img.naturalHeight;
    return { id: uid(), kind: "photo", url, el: img, w, h, takenAt, takenMs: file.lastModified || undefined, file, ...stills(img, w, h), stats: measure(img, w, h) };
  } catch (e) {
    console.warn("skipped", file.name, e);
    URL.revokeObjectURL(url);
    return null;
  }
}

export async function shotFromUrl(url: string, label: string): Promise<Shot> {
  const img = await loadImage(url);
  const w = img.naturalWidth, h = img.naturalHeight;
  return { id: uid(), kind: "photo", url, el: img, w, h, label, demo: true, ...stills(img, w, h), stats: measure(img, w, h) };
}

/** A video from a URL (a fan's clip on the server, for the Artist Studio). */
export async function shotFromVideoUrl(url: string, label?: string): Promise<Shot> {
  const v = await loadVideo(url);
  const dur = isFinite(v.duration) ? v.duration : 5;
  await seek(v, dur / 2);
  const w = v.videoWidth, h = v.videoHeight;
  return { id: uid(), kind: "video", url, el: v, w, h, durationS: dur, label, ...stills(v, w, h), stats: measure(v, w, h) };
}

/* Get a video ready to play from its in-point. */
export function cueVideo(v: HTMLVideoElement, t: number) {
  if (Math.abs(v.currentTime - t) > 0.3) v.currentTime = Math.max(0, Math.min(t, (v.duration || 1) - 0.1));
}
