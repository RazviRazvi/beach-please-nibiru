/* Turning fan clips into a cut: shared by the fan's Story Studio and the artist's Studio. */
import type { Cut, Edit, Role } from "../story/director";
import type { Shot } from "../story/media";
import type { Clip, CopyVariant, Review } from "./api";

/** Stretches or trims a cut to 15, 30 or 60 seconds: hype shots repeat (with new effects) or leave; the intro, the drop and the outro stay. */
export function fitLength(edit: Edit, seconds: number, beat: number): Edit {
  const target = seconds - 8 * beat;
  let seq = edit.sequence.map((c) => ({ ...c }));
  const dur = () => seq.reduce((a, c) => a + c.beats * beat, 0);
  while (dur() > target + beat * 2 && seq.length > 3) {
    const i = seq.findIndex((c, k) => k > 0 && (c.role === "build" || c.role === "peak"));
    if (i < 0) {
      const big = seq.find((c) => c.beats > 2);
      if (!big) break;
      big.beats = big.beats === 8 ? 4 : 2;
      continue;
    }
    seq.splice(i, 1);
  }
  const extra = edit.sequence.filter((c) => c.role !== "intro" && c.role !== "outro");
  const effects = ["glitch", "whip", "punch-in", "strobe"] as const;
  let k = 0;
  while (dur() < target - beat * 2 && extra.length && k < 48) {
    const c = extra[k % extra.length];
    const at = seq.findIndex((x) => x.role === "outro");
    seq.splice(at < 0 ? seq.length : at, 0, { ...c, role: "peak", beats: 4, effect: effects[k % effects.length] });
    k++;
  }
  seq = seq.map((c) => ({ ...c }));
  return { ...edit, sequence: seq };
}

/** Scores a clip on the device from its measured picture (and its crowd sound, when there is some): used when Claude is not connected. */
export function deviceReview(c: Clip, crowdLift?: number): Review {
  const st = c.stats ?? {};
  const b = st.brightness ?? 0.3, sat = st.saturation ?? 0.3, sh = st.sharpness ?? 0.3, con = st.contrast ?? 0.3, fy = st.focusY ?? 0.5;
  const energy = Math.min(1, sat * 0.5 + con * 0.35 + sh * 0.2 + (c.kind === "video" ? 0.15 : 0));
  const lift = crowdLift ?? 1;
  return {
    energy,
    singalong: Math.min(1, c.kind === "video" ? 0.35 + Math.max(0, lift - 1) * 0.8 : 0.2 + energy * 0.3),
    frontRow: Math.min(1, 0.15 + sh * 0.3 + con * 0.25 + (1 - Math.abs(fy - 0.45)) * 0.25),
    dropMoment: Math.min(1, energy * 0.7 + b * 0.5),
    faces: "crowd",
    privacy: false,
    usable: b > 0.06 && sh > 0.04,
    note: c.kind === "video" ? (lift > 1.25 ? "The crowd gets loud here" : "Steady clip") : energy > 0.55 ? "Bright, loud moment" : "Calm shot",
    source: "device",
  };
}

const CAPTIONS: Record<Role, string[]> = {
  intro: ["HERE WE GO", "GATES OPEN", "FRONT LEFT"],
  build: ["HANDS UP", "LOUDER", "SING IT", "ALL OF US"],
  drop: ["THE DROP", "BASS FACE", "GO CRAZY"],
  peak: ["NO SLEEP", "ONE MORE", "LIGHTS UP", "UNREAL"],
  outro: ["SEE YOU 2027", "BEST NIGHT"],
};

export type Variant = "hook-first" | "build-up" | "lyric";
export const VARIANTS: { id: Variant; name: string; line: string }[] = [
  { id: "hook-first", name: "A · Hook first", line: "Opens on the drop: the first second sells it" },
  { id: "build-up", name: "B · Build-up", line: "Builds to the drop like the set did" },
  { id: "lyric", name: "C · Lyric", line: "Karaoke captions on the official lyrics" },
];

/** An edit from fan clips: the clip with the biggest moment takes the drop, the rest keep the night's order. */
export function editFromClips(clips: Clip[], shots: Map<string, Shot>, variant: Variant, startS: Map<string, number> = new Map()): { edit: Edit; ids: Map<string, string> } {
  const ids = new Map<string, string>(); // shot id → clip id
  const usable = clips.filter((c) => shots.has(c.id));
  const sorted = [...usable].sort((a, b) => (a.time ?? "").localeCompare(b.time ?? "") || a.createdAt - b.createdAt);
  const score = (c: Clip) => (c.review?.dropMoment ?? 0.5) + (c.review?.energy ?? 0.5) * 0.5;
  const drop = [...sorted].sort((a, b) => score(b) - score(a))[0];
  const rest = sorted.filter((c) => c !== drop);
  let order: { c: Clip; role: Role }[];
  if (variant === "hook-first") {
    order = [{ c: drop, role: "drop" }, ...rest.map((c, i) => ({ c, role: (i === rest.length - 1 && rest.length > 2 ? "outro" : "peak") as Role }))];
  } else {
    const half = Math.ceil(rest.length / 2);
    order = [
      ...(rest[0] ? [{ c: rest[0], role: "intro" as Role }] : []),
      ...rest.slice(1, half).map((c) => ({ c, role: "build" as Role })),
      { c: drop, role: "drop" as Role },
      ...rest.slice(half).map((c, i, arr) => ({ c, role: (i === arr.length - 1 && arr.length > 1 ? "outro" : "peak") as Role })),
    ];
  }
  const sequence: Cut[] = order
    .filter((o) => o.c)
    .map(({ c, role }, i) => {
      const sh = shots.get(c.id)!;
      ids.set(sh.id, c.id);
      return {
        id: sh.id,
        caption: CAPTIONS[role][i % CAPTIONS[role].length],
        role,
        beats: role === "intro" ? 8 : role === "outro" ? 4 : role === "drop" ? 4 : (c.review?.energy ?? 0.5) > 0.6 ? 2 : 4,
        effect: role === "drop" ? "flash" : role === "intro" || role === "outro" ? "slow-zoom" : i % 2 ? "whip" : "punch-in",
        focusX: sh.stats.focusX,
        focusY: sh.stats.focusY,
        startS: startS.get(c.id) ?? 0,
      };
    });
  return {
    edit: { title: "", subtitle: "", vibe: "", sequence, skipped: [], notes: [], hashtags: [] },
    ids,
  };
}

/** Post copy written on the device, for when Claude is not connected. Credits every fan who gave a handle. */
export function localCopy(o: { artist: string; fest: "bp" | "nb"; song?: string; released?: boolean; releaseDate?: string; fans: string[]; cut: string }): CopyVariant[] {
  const tag = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "");
  const festTag = o.fest === "bp" ? "BeachPlease" : "NIBIRU";
  const credit = o.fans.length ? `filmed by ${o.fans.map((f) => "@" + f.replace(/^@/, "")).join(" ")}` : "filmed by the crowd";
  const cta = o.released === false ? `out ${o.releaseDate || "soon"}, pre-save now` : "out now";
  const song = o.song ? `"${o.song}"` : "this one";
  const tags = [tag(o.artist), festTag, "Costinesti", ...(o.song ? [tag(o.song)] : [])];
  if (o.fest === "nb")
    return [
      { id: "hook-first", platform: "tiktok", hookLine: `POV: ${song} pe NIBIRU`, caption: `Așa a sunat ${song} pe NIBIRU. Mulțumim, ${credit.replace("filmed by", "filmat de")} · ${cta}`, hashtags: [...tags, "fyp"] },
      { id: "crowd-pride", platform: "tiktok", hookLine: "Voi ați cântat mai tare", caption: `Voi ați cântat mai tare decât boxele. ${credit.replace("filmed by", "filmat de")} 💗`, hashtags: tags },
      { id: "release", platform: "instagram", hookLine: song, caption: `${song} · ${cta}. Filmat de voi pe NIBIRU, ${credit.replace("filmed by", "")}.`, hashtags: tags },
      { id: "thanks", platform: "instagram", hookLine: "Mulțumim, Costinești", caption: `O seară pe care n-o uităm. ${credit.replace("filmed by", "Filmat de")}.`, hashtags: tags },
    ];
  return [
    { id: "hook-first", platform: "tiktok", hookLine: `POV: front left when ${song} drops`, caption: `${song} at Beach, Please! hit different. ${credit} · ${cta}`, hashtags: [...tags, "fyp"] },
    { id: "crowd-pride", platform: "tiktok", hookLine: "Y'all were louder than the speakers", caption: `Costinești, y'all were louder than the speakers 🔊 ${credit}`, hashtags: tags },
    { id: "release", platform: "instagram", hookLine: song, caption: `${song} · ${cta}. Shot by the real ones at Beach, Please! 2026, ${credit}.`, hashtags: tags },
    { id: "thanks", platform: "instagram", hookLine: "Thank you, Costinești", caption: `Not a night I'll forget. ${credit[0].toUpperCase() + credit.slice(1)}.`, hashtags: tags },
  ];
}
