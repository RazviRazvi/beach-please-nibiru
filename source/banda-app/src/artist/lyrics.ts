/* Timed lyrics in the common LRC format ("[01:02.30] line"), for karaoke captions. */
export type Lyric = { t: number; text: string };

export function parseLrc(src?: string): Lyric[] {
  if (!src) return [];
  const out: Lyric[] = [];
  for (const raw of src.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of stamps) {
      const frac = m[3] ? Number(m[3]) / Math.pow(10, m[3].length) : 0;
      out.push({ t: Number(m[1]) * 60 + Number(m[2]) + frac, text });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The line at song time t, how far through it we are (0–1), and the next line. */
export function lineAt(lyrics: Lyric[], t: number) {
  let i = -1;
  for (let k = 0; k < lyrics.length; k++) if (lyrics[k].t <= t) i = k;
  if (i < 0 || !lyrics[i].text) return null;
  const end = lyrics[i + 1]?.t ?? lyrics[i].t + 4;
  return { text: lyrics[i].text, progress: Math.min(1, Math.max(0, (t - lyrics[i].t) / Math.max(0.4, end - lyrics[i].t))), since: t - lyrics[i].t, next: lyrics[i + 1]?.text };
}
