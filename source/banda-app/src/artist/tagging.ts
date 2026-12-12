/* Which artist a fan's clip belongs to: the clip's time (and stage, when the phone or the gallery says it) against
   the official schedule (V6_DATA.sets). Then which song: the official track it matches by sound (audio.ts), or,
   for photos, the song that was most likely playing at that minute of the set. */

/* eslint-disable @typescript-eslint/no-explicit-any */
const win = window as any;
const D = () => win.V6_DATA;
const L = () => win.V6_LOGIC;
/* eslint-enable @typescript-eslint/no-explicit-any */

export type SetInfo = { id: string; artist: string; stageId: string; stage: string; day: string; dayLong: string; time: string; end: string; startMin: number; endMin: number };
export type Tag = { set: SetInfo; minute: number; how: "stage+time" | "time+plan" | "time" };

/** Minutes after midnight, with the small hours counted as the same festival night (01:20 → 25:20). */
export function minutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return (h < 6 ? h + 24 : h) * 60 + (m || 0);
}

export function setInfo(s: any, fest: "bp" | "nb"): SetInfo {
  const day = L().dayById ? L().dayById(s.day) : D().days.find((d: any) => d.id === s.day);
  return {
    id: s.id, artist: s.artist, stageId: s.stageId, stage: L().stageName(s.stageId, fest), day: s.day, dayLong: day?.long ?? s.day,
    time: s.time, end: s.end, startMin: minutes(s.time), endMin: minutes(s.end) <= minutes(s.time) ? minutes(s.end) + 24 * 60 : minutes(s.end),
  };
}

export function allSets(fest: "bp" | "nb"): SetInfo[] {
  return (D().sets as any[]).map((s) => setInfo(s, fest));
}

export function artists(fest: "bp" | "nb") {
  const seen = new Map<string, SetInfo[]>();
  for (const s of allSets(fest)) seen.set(s.artist, [...(seen.get(s.artist) ?? []), s]);
  return [...seen.entries()].map(([name, sets]) => ({ name, sets, headliner: (D().sets as any[]).some((x) => x.artist === name && x.headliner) }));
}

/** The set playing on `dayId` at `hhmm` (on `stageName` if known). Prefers a set the fan planned to see. */
export function tagAt(fest: "bp" | "nb", dayId: string, hhmm: string, stageName?: string, going: string[] = []): Tag | null {
  const t = minutes(hhmm);
  const sets = allSets(fest).filter((s) => s.day === dayId && t >= s.startMin - 5 && t <= s.endMin + 5);
  if (!sets.length) return null;
  const byStage = stageName ? sets.find((s) => s.stage.toLowerCase() === stageName.toLowerCase() || s.stageId === stageName.toLowerCase()) : undefined;
  if (byStage) return { set: byStage, minute: t - byStage.startMin, how: "stage+time" };
  const planned = sets.find((s) => going.includes(s.id));
  if (planned) return { set: planned, minute: t - planned.startMin, how: "time+plan" };
  const main = sets.find((s) => s.stageId === "main") ?? sets[0];
  return { set: main, minute: t - main.startMin, how: "time" };
}

/** Reads "Main Stage · 23:41" or "Wednesday · 21:31" (the gallery's lines) into a stage and a time. */
export function parseLine(line?: string): { stage?: string; time?: string } {
  if (!line) return {};
  const time = line.match(/\b(\d{1,2}:\d{2})\b/)?.[1];
  const head = line.split("·")[0]?.trim();
  const isStage = !!head && /stage|arena/i.test(head);
  return { time, stage: isStage ? head : undefined };
}

/** The song most likely playing `minute` minutes into a set: an even split of the set over its catalogue tracks, or "Song n". */
export function songAt(set: SetInfo, minute: number, titles: string[]) {
  const songLen = 3.4;
  const n = Math.max(1, Math.round((set.endMin - set.startMin) / songLen));
  const i = Math.min(n - 1, Math.max(0, Math.floor(minute / songLen)));
  if (titles.length) return { title: titles[i % titles.length], index: i, estimated: true };
  return { title: `Song ${i + 1} of the set`, index: i, estimated: true };
}

export function hhmm(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
