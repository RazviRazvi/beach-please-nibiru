/* Stand-in fan clips for when the banda-app server is not running. */
import type { ClipRow, ClipStatus, UgcData } from "../data/types.ts";
import type { Model } from "./model.ts";
import { hash, pick, rnd } from "./rng.ts";
import { handle } from "./reports.ts";
import { hhmm } from "./time.ts";

const cache = new Map<string, UgcData>();
export function demoUgc(m: Model): UgcData {
  const hit = cache.get(m.id);
  if (hit) return hit;
  const clips: ClipRow[] = [];
  for (const s of m.f.sets.filter((x) => x.headliner && !x.event)) {
    const n = m.long ? 1 + (hash(`clips|${s.id}`) % 3) : 2 + (hash(`clips|${s.id}`) % 4);
    for (let i = 0; i < n; i++) {
      const k = `clip|${s.id}|${i}`, r = rnd(`${k}s`);
      const withdrawn = rnd(`${k}w`) < 0.12;
      const status: ClipStatus = withdrawn ? "new" : r < 0.4 ? "new" : r < 0.68 ? "approved" : r < 0.88 ? "featured" : "rejected";
      clips.push({
        id: `demo_${s.id}_${i}`, artist: s.artist, stage: m.stage(s.stage), day: m.f.days.find((d) => d.id === s.day)!.long, dayId: s.day,
        time: hhmm(s.from + Math.floor(rnd(`${k}t`) * (s.to - s.from))), fan: handle(k), kind: rnd(`${k}k`) < 0.62 ? "video" : "photo", song: rnd(`${k}m`) < 0.6 ? "Song recognised" : "",
        status, consent: withdrawn ? "withdrawn" : "given", demo: true, media: null, festival: m.id,
      });
    }
  }
  const heads = [...new Set(m.f.sets.filter((s) => s.headliner && !s.event).map((s) => s.artist))];
  const data: UgcData = {
    live: false,
    clips,
    posts: heads.slice(0, 5).map((artist, i) => ({ id: `demo_post_${i}`, artist, platform: i % 2 ? "instagram" : "tiktok", clips: 3 + (hash(`pc${artist}`) % 5), lengthS: pick(`pl${artist}`, [15, 21, 30]), status: "simulated", views: 12_000 + (hash(`pv${artist}`) % 60_000), festival: m.id })),
    challenges: heads.slice(0, 3).map((artist, i) => ({ id: `demo_ch_${i}`, artist, prompt: ["Film the loudest chorus", "Show us your front row", "Your best drop reaction"][i], entries: 20 + (hash(`ce${artist}`) % 160), festival: m.id })),
    tracks: heads.slice(0, 4).map((artist, i) => ({ id: `demo_tr_${i}`, artist, title: `Demo track ${i + 1}`, released: i !== 2, demo: true })),
  };
  cache.set(m.id, data);
  return data;
}
