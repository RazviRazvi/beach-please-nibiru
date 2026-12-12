/* Listening, on the phone or in the browser, to two kinds of sound:
   - the artist's official track (from the catalogue): where its hook is, and its tempo;
   - a fan's video: where the crowd is loudest (the sing-along), which official song it is, and where in that song,
     and how several fans' videos of the same moment line up with each other.
   Everything works on an "onset envelope": how much new sound starts in each 20 ms. Crowd audio is noisy, but the
   kick, the snare and the crowd's shouts on the beat survive, and that is enough to match and align. */

import { BPM, Track } from "../story/music";

export const ENV_RATE = 50; // envelope frames per second

let ctx: AudioContext | null = null;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

/** Decodes the audio of a file or URL (mp3, m4a, wav, or the sound of an mp4/mov video). Null when there is none. */
export async function decode(src: Blob | string): Promise<AudioBuffer | null> {
  try {
    const buf = typeof src === "string" ? await (await fetch(src)).arrayBuffer() : await src.arrayBuffer();
    return await new Promise<AudioBuffer>((res, rej) => ac().decodeAudioData(buf.slice(0), res, rej));
  } catch {
    return null;
  }
}

function mono(b: AudioBuffer) {
  const n = b.length, out = new Float32Array(n);
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) out[i] += d[i] / b.numberOfChannels;
  }
  return out;
}

/** RMS loudness per frame, and the onset envelope (positive change of a high-passed loudness), both at ENV_RATE. */
export function analyse(b: AudioBuffer) {
  const x = mono(b);
  const hop = Math.round(b.sampleRate / ENV_RATE);
  const frames = Math.floor(x.length / hop);
  const rms = new Float32Array(frames), hi = new Float32Array(frames), onset = new Float32Array(frames);
  let prev = 0;
  for (let f = 0; f < frames; f++) {
    let s = 0, h = 0;
    const o = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = x[o + i];
      s += v * v;
      const d = v - prev; // a first difference is a cheap high-pass: it keeps the attacks, drops the rumble
      prev = v;
      h += d * d;
    }
    rms[f] = Math.sqrt(s / hop);
    hi[f] = Math.log(1e-6 + Math.sqrt(h / hop));
  }
  for (let f = 1; f < frames; f++) onset[f] = Math.max(0, hi[f] - hi[f - 1]);
  normalise(onset);
  return { rms, onset, duration: b.duration };
}

function normalise(a: Float32Array) {
  let m = 0, s = 0;
  for (const v of a) m += v;
  m /= a.length || 1;
  for (let i = 0; i < a.length; i++) {
    a[i] -= m;
    s += a[i] * a[i];
  }
  s = Math.sqrt(s / (a.length || 1)) || 1;
  for (let i = 0; i < a.length; i++) a[i] /= s;
}

/** Tempo by autocorrelation of the onset envelope. Every candidate from 85 to 170 BPM (in half-BPM steps, with fractional lags) is
    scored on its beat, its two-beat and its bar: the true tempo lines up on all three, while triplet hats or a half-time
    kick only line up on one. */
export function tempo(onset: Float32Array) {
  const n = onset.length;
  const ac = (lag: number) => {
    const l0 = Math.floor(lag), f = lag - l0;
    if (l0 + 2 >= n) return 0;
    let s = 0;
    for (let i = l0 + 1; i < n; i++) s += onset[i] * (onset[i - l0] * (1 - f) + onset[i - l0 - 1] * f);
    return s / (n - l0);
  };
  let best = -Infinity, bpm = 120;
  for (let b = 85; b <= 170; b += 0.5) {
    const L = (60 * ENV_RATE) / b;
    const score = ac(L) + 0.6 * ac(2 * L) + 0.6 * ac(4 * L) + 0.2 * ac(L / 2);
    const prior = 1 - Math.min(0.15, Math.abs(b - 125) / 600);
    if (score * prior > best) (best = score * prior), (bpm = b);
  }
  return bpm;
}

/** The hook: the loudest sustained window of the song (the chorus, nearly always), snapped to a bar of the tempo. */
export function hook(rms: Float32Array, bpm: number, lengthS = 15) {
  const win = Math.round(lengthS * ENV_RATE);
  if (rms.length <= win) return { start: 0, end: rms.length / ENV_RATE };
  let s = 0;
  for (let i = 0; i < win; i++) s += rms[i];
  let best = s, at = 0;
  for (let i = win; i < rms.length; i++) {
    s += rms[i] - rms[i - win];
    if (s > best) (best = s), (at = i - win + 1);
  }
  const bar = (4 * 60) / bpm;
  const start = Math.max(0, Math.round(at / ENV_RATE / bar) * bar);
  return { start, end: start + lengthS };
}

/** In a fan's video: the loudest few seconds (the crowd singing or the drop), as an in-point. */
export function crowdPeak(rms: Float32Array, windowS = 3) {
  const win = Math.max(1, Math.round(windowS * ENV_RATE));
  let s = 0, best = -1, at = 0;
  for (let i = 0; i < rms.length; i++) {
    s += rms[i];
    if (i >= win) s -= rms[i - win];
    if (i >= win - 1 && s > best) (best = s), (at = i - win + 1);
  }
  let mean = 0;
  for (const v of rms) mean += v;
  mean /= rms.length || 1;
  return { start: at / ENV_RATE, loudness: best / win, lift: mean ? best / win / mean : 1 };
}

/** Where `needle` sits inside `hay` (both onset envelopes): normalised cross-correlation. Returns the offset in seconds and a score 0–1. */
export function locate(needle: Float32Array, hay: Float32Array, maxShiftS?: number) {
  const n = needle.length;
  if (n < ENV_RATE || hay.length < n) return { offset: 0, score: 0 };
  const maxLag = Math.min(hay.length - n, maxShiftS ? Math.round(maxShiftS * ENV_RATE) : hay.length - n);
  let nn = 0;
  for (let i = 0; i < n; i++) nn += needle[i] * needle[i];
  let best = -Infinity, at = 0;
  for (let lag = 0; lag <= maxLag; lag++) {
    let s = 0, hh = 0;
    for (let i = 0; i < n; i++) {
      const h = hay[lag + i];
      s += needle[i] * h;
      hh += h * h;
    }
    const r = s / Math.sqrt(nn * hh || 1);
    if (r > best) (best = r), (at = lag);
  }
  return { offset: at / ENV_RATE, score: Math.max(0, best) };
}

/** How two clips of the same moment line up: the lag (in seconds) to add to b's time to land on a's. */
export function align(a: Float32Array, b: Float32Array, maxShiftS = 20) {
  const maxLag = Math.round(maxShiftS * ENV_RATE);
  let best = -Infinity, at = 0;
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let s = 0, aa = 0, bb = 0, n = 0;
    for (let i = Math.max(0, lag); i < Math.min(a.length, b.length + lag); i++) {
      const x = a[i], y = b[i - lag];
      s += x * y;
      aa += x * x;
      bb += y * y;
      n++;
    }
    if (n < ENV_RATE * 2) continue;
    const r = s / Math.sqrt(aa * bb || 1);
    if (r > best) (best = r), (at = lag);
  }
  return { lag: at / ENV_RATE, score: Math.max(0, best) };
}

export type Analysed = { rms: Float32Array; onset: Float32Array; duration: number };
export type TrackInfo = Analysed & { id: string; bpm: number; hookStart: number; buffer: AudioBuffer };

/** Which official track a fan's video is, and where in it. Null when nothing matches well enough. */
export function matchSong(clip: Analysed, tracks: TrackInfo[]) {
  let best: { track: TrackInfo; offset: number; score: number } | null = null;
  // the first 12 s of the clip is plenty; longer only slows the search
  const needle = clip.onset.slice(0, Math.min(clip.onset.length, 12 * ENV_RATE));
  for (const t of tracks) {
    const r = locate(needle, t.onset);
    if (!best || r.score > best.score) best = { track: t, offset: r.offset, score: r.score };
  }
  return best && best.score >= 0.18 ? best : null;
}

/** Analyses an official track once: tempo, hook, envelopes. */
export async function trackInfo(id: string, url: string): Promise<TrackInfo | null> {
  const buffer = await decode(url);
  if (!buffer) return null;
  const a = analyse(buffer);
  const bpm = tempo(a.onset);
  return { ...a, id, bpm, hookStart: hook(a.rms, bpm).start, buffer };
}

/** Renders a buffer of the procedural BANDA beat, so the whole pipeline can be shown without an official master. */
export async function demoTrack(style: "trap" | "house", seconds = 64): Promise<Blob> {
  const rate = 44100;
  const off = new OfflineAudioContext(2, rate * seconds, rate);
  const t = new Track(off as unknown as AudioContext, off.destination, style);
  const B = 60 / BPM[style];
  // intro, build, a drop, a chorus, a breakdown, a second chorus: so the hook finder has something to find
  t.schedule(0, seconds, [
    { start: 0, end: B * 16, role: "intro" },
    { start: B * 16, end: B * 32, role: "build" },
    { start: B * 32, end: B * 64, role: "drop" },
    { start: B * 64, end: seconds, role: "peak" },
  ]);
  return wav(await off.startRendering());
}

function wav(b: AudioBuffer): Blob {
  const n = b.length, ch = b.numberOfChannels, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  out.setUint32(4, 36 + n * ch * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, b.sampleRate, true);
  out.setUint32(28, b.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  w(36, "data");
  out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => b.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  return new Blob([out], { type: "audio/wav" });
}
