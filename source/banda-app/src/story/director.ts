/* The client side of the AI director: asks Claude (through our server) for the edit,
   and falls back to an on-device director built on the measured stats when there is no network or no key. */
import type { Shot } from "./media";

export type Effect = "punch-in" | "whip" | "flash" | "glitch" | "slow-zoom" | "strobe";
export type Role = "intro" | "build" | "drop" | "peak" | "outro";
export type Cut = { id: string; caption: string; role: Role; beats: number; effect: Effect; focusX: number; focusY: number; startS: number };
export type Edit = { title: string; subtitle: string; vibe: string; sequence: Cut[]; skipped: { id: string; reason: string }[]; notes: string[]; hashtags: string[] };
export type Directed = { edit: Edit; source: "claude" | "device"; message?: string };

const POOLS: Record<"bp" | "nb", Record<Role, string[]>> = {
  bp: {
    intro: ["GATES OPEN", "NIGHT ONE", "WE MADE IT", "COSTINEȘTI", "HERE WE GO"],
    build: ["FRONT LEFT", "HANDS UP", "THE CREW", "LOUDER", "SING IT", "NO PHONES*"],
    drop: ["BASS FACE", "THE DROP", "GO CRAZY", "WE'RE HERE"],
    peak: ["NO SLEEP", "LIGHTS UP", "ONE MORE", "UNREAL", "ALL OF US"],
    outro: ["SEE YOU 2027", "SUNRISE", "HOME (NOT YET)", "BEST NIGHT"],
  },
  nb: {
    intro: ["PE PLANETĂ", "AM AJUNS", "PRIMA SEARĂ", "COSTINEȘTI", "HAI CĂ ÎNCEPE"],
    build: ["ÎNCĂ O TURĂ", "GAȘCA", "MÂINILE SUS", "PE PROMENADĂ", "ROATA MARE"],
    drop: ["CEA MAI TARE VARĂ", "ACUM!", "AICI SUNTEM", "TOATĂ NOAPTEA"],
    peak: ["NU DORMIM", "ÎNCĂ UNA", "LUMINI", "NOI DOI", "TOȚI"],
    outro: ["NE VEDEM", "RĂSĂRIT", "ACASĂ (ÎNCĂ NU)", "VARA ASTA"],
  },
};

function pick<T>(arr: T[], seed: number) {
  return arr[Math.abs(seed) % arr.length];
}

export function localDirector(shots: Shot[], fest: "bp" | "nb", crew?: string, day?: string): Edit {
  const scored = shots.map((s) => {
    const st = s.stats;
    const usable = st.brightness > 0.06 && st.sharpness > 0.04;
    const energy = st.saturation * 0.5 + st.contrast * 0.3 + st.sharpness * 0.2 + (s.kind === "video" ? 0.15 : 0);
    const calm = st.warmth * 0.6 + st.brightness * 0.4;
    return { s, usable, energy, calm };
  });
  const skipped = scored.filter((x) => !x.usable).map((x) => ({ id: x.s.id, reason: x.s.stats.brightness <= 0.06 ? "Too dark to read" : "Too blurry" }));
  let pool = scored.filter((x) => x.usable);
  if (!pool.length) pool = scored;
  pool = pool.slice(0, 10);
  const byEnergy = [...pool].sort((a, b) => b.energy - a.energy);
  const drop = byEnergy[0];
  const rest = pool.filter((x) => x !== drop);
  const intro = [...rest].sort((a, b) => b.calm - a.calm)[0];
  const outro = rest.length > 2 ? [...rest].filter((x) => x !== intro).sort((a, b) => b.calm - a.calm)[0] : undefined;
  const middle = rest.filter((x) => x !== intro && x !== outro).sort((a, b) => a.energy - b.energy);
  const build = middle.slice(0, Math.ceil(middle.length / 2));
  const peak = middle.slice(Math.ceil(middle.length / 2)).reverse();
  const order: { x: (typeof pool)[number]; role: Role }[] = [
    ...(intro ? [{ x: intro, role: "intro" as Role }] : []),
    ...build.map((x) => ({ x, role: "build" as Role })),
    { x: drop, role: "drop" as Role },
    ...peak.map((x) => ({ x, role: "peak" as Role })),
    ...(outro ? [{ x: outro, role: "outro" as Role }] : []),
  ];
  const used = new Set<string>();
  const effects: Record<Role, Effect[]> = { intro: ["slow-zoom"], build: ["punch-in", "whip", "glitch"], drop: ["flash", "strobe"], peak: ["glitch", "whip", "punch-in"], outro: ["slow-zoom"] };
  const sequence: Cut[] = order.map(({ x, role }, i) => {
    const pool = POOLS[fest][role];
    let cap = pick(pool, i * 7 + x.s.id.length);
    for (let k = 0; used.has(cap) && k < 6; k++) cap = pick(pool, i * 7 + k + 1);
    used.add(cap);
    if (role === "build" && crew && i === 1) cap = crew.toUpperCase().slice(0, 16);
    return {
      id: x.s.id,
      caption: cap,
      role,
      // the first peak holds 4 beats so the renderer can split or grid it; other hype shots cut fast
      beats: role === "intro" || role === "outro" ? 8 : role === "drop" ? 4 : role === "peak" && x === peak[0] ? 4 : x.energy > 0.45 ? 2 : 4,
      effect: pick(effects[role], i),
      focusX: x.s.stats.focusX,
      focusY: x.s.stats.focusY,
      startS: x.s.kind === "video" ? Math.max(0, (x.s.durationS ?? 4) / 2 - 1.5) : 0,
    };
  });
  const night = fest === "bp" ? "Beach, Please!" : "NIBIRU";
  return {
    title: fest === "bp" ? `${(day?.split(/\s+/)[0] || "Wednesday").toUpperCase()} NIGHT` : "VARA PE PLANETĂ",
    subtitle: fest === "bp" ? `${night} · Costinești 2026` : "Stațiunea NIBIRU • Costinești",
    vibe: fest === "bp" ? "Loud, sweaty and exactly where you wanted to be." : "Neon, mare și gașca ta. Exact cum trebuia.",
    sequence,
    skipped,
    notes: [
      `Opening on the calmest shot to set the scene.`,
      `Your most electric shot lands on the drop.`,
      sequence.length >= 4 ? `The peak gets a split-screen so more of your night fits.` : `Short and punchy, built for Stories.`,
      skipped.length ? `Left out ${skipped.length} that were too dark or blurry.` : `Every shot made the cut.`,
      `Ending soft, so it loops nicely on Stories.`,
    ],
    hashtags: fest === "bp" ? ["BeachPlease", "BP2026", "Costinesti"] : ["NIBIRU", "Costinesti", "BeachPlease"],
  };
}

/** Whether the server has Claude credentials. Asked before each cut, so a server without a key gets no request (and logs no 503). */
async function aiReady(): Promise<boolean> {
  try {
    const r = await fetch("/api/health", { cache: "no-store" });
    const j = await r.json();
    return !!j.ai;
  } catch {
    return false;
  }
}

export type Personal = { voice: "fan" | "artist"; tone?: "chill" | "hype" | "funny"; personal?: { name?: string; crew?: string; members?: string[]; sets?: { artist: string; time: string; stage: string }[]; shotTimes?: Record<string, string> } };

export async function direct(shots: Shot[], fest: "bp" | "nb", template: string, crew?: string, day?: string, who?: Personal): Promise<Directed> {
  if (!(await aiReady())) return { edit: localDirector(shots, fest, crew, day), source: "device", message: "Claude isn't connected on the server · cut on your phone" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch("/api/story/direct", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        festival: fest,
        template,
        crew,
        day,
        ...(who ?? {}),
        shots: shots.slice(0, 16).map((s) => ({ id: s.id, kind: s.kind, image: s.still, durationS: s.durationS, takenAt: s.takenAt })),
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.edit?.sequence?.length) return { edit: j.edit, source: "claude" };
    return { edit: localDirector(shots, fest, crew, day), source: "device", message: j.message };
  } catch {
    return { edit: localDirector(shots, fest, crew, day), source: "device", message: "Offline · cut on your phone" };
  } finally {
    clearTimeout(timer);
  }
}
