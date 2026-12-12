/* The AI Story Director.
   Takes small stills of the festival-goer's own photos and videos, looks at them with Claude (vision),
   and returns an edit decision list: which shots, in which order, how many beats each, which cut effect,
   where the subject is (so the renderer zooms on it), the caption on each shot and the story's title.
   The client renders the reel itself (canvas + Web Audio), so only stills ever leave the phone. */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export const EFFECTS = ["punch-in", "whip", "flash", "glitch", "slow-zoom", "strobe"] as const;
export const ROLES = ["intro", "build", "drop", "peak", "outro"] as const;

export const ShotIn = z.object({
  id: z.string().max(40),
  kind: z.enum(["photo", "video"]),
  image: z.string().max(400_000), // base64 jpeg, no data: prefix
  durationS: z.number().optional(),
  takenAt: z.string().max(40).optional(),
});
export const DirectIn = z.object({
  festival: z.enum(["bp", "nb"]),
  template: z.string().max(40),
  crew: z.string().max(60).optional(),
  day: z.string().max(60).optional(),
  shots: z.array(ShotIn).min(1).max(16),
  /** "fan": a personal story for the attendee's own Instagram, in their voice. "artist": the festival's and artist's branded cut. */
  voice: z.enum(["fan", "artist"]).default("artist"),
  tone: z.enum(["chill", "hype", "funny"]).optional(),
  personal: z
    .object({
      name: z.string().max(40).optional(),
      crew: z.string().max(60).optional(),
      members: z.array(z.string().max(40)).max(12).optional(),
      sets: z.array(z.object({ artist: z.string().max(80), time: z.string().max(10), stage: z.string().max(40) })).max(16).optional(),
      shotTimes: z.record(z.string(), z.string().max(40)).optional(),
    })
    .optional(),
});
export type DirectInT = z.infer<typeof DirectIn>;

export const Edit = z.object({
  title: z.string(),
  subtitle: z.string(),
  vibe: z.string(),
  sequence: z.array(
    z.object({
      id: z.string(),
      caption: z.string(),
      role: z.enum(ROLES),
      beats: z.number(),
      effect: z.enum(EFFECTS),
      focusX: z.number(),
      focusY: z.number(),
      startS: z.number(),
    }),
  ),
  skipped: z.array(z.object({ id: z.string(), reason: z.string() })),
  notes: z.array(z.string()),
  hashtags: z.array(z.string()),
});
export type EditT = z.infer<typeof Edit>;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "subtitle", "vibe", "sequence", "skipped", "notes", "hashtags"],
  properties: {
    title: { type: "string", description: "Artist voice: poster headline, 1-3 words, max 18 characters, no emoji. Fan voice: the opening line the fan would type, max 32 characters, lowercase, one emoji at most" },
    subtitle: { type: "string", description: "One short line under the title, max 40 characters" },
    vibe: { type: "string", description: "How the night felt, one sentence, max 80 characters" },
    sequence: {
      type: "array",
      description: "The cut, in play order. 4 to 10 shots.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "caption", "role", "beats", "effect", "focusX", "focusY", "startS"],
        properties: {
          id: { type: "string" },
          caption: { type: "string", description: "Artist voice: big caption, 1-3 words, max 16 characters, no emoji. Fan voice: what the fan would type on this frame, max 40 characters, lowercase, first person, one emoji at most" },
          role: { type: "string", enum: [...ROLES] },
          beats: { type: "integer", description: "How long the shot stays, in beats at 124 BPM: 2, 4 or 8" },
          effect: { type: "string", enum: [...EFFECTS], description: "Transition into this shot" },
          focusX: { type: "number", description: "Horizontal centre of interest, 0 (left) to 1 (right)" },
          focusY: { type: "number", description: "Vertical centre of interest, 0 (top) to 1 (bottom)" },
          startS: { type: "number", description: "For videos: in-point in seconds. Photos: 0" },
        },
      },
    },
    skipped: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "reason"],
        properties: { id: { type: "string" }, reason: { type: "string", description: "max 50 characters" } },
      },
    },
    notes: {
      type: "array",
      description: "3 to 6 short director notes shown to the user while the story renders, max 60 characters each, friendly, specific to what you saw",
      items: { type: "string" },
    },
    hashtags: { type: "array", items: { type: "string" }, description: "3 to 5 hashtags without the # sign" },
  },
} as const;

const BRAND = {
  bp: "Beach, Please! (Nibiru, Costinești, Romania, 8-12 July 2026), \"the world's largest hip-hop festival\". Voice: English, short, loud, hip-hop. Look: #00FF00 on near-black, ultra-condensed poster capitals, thermal night-vision green photos, the green ▼ ticker bar, magenta triangles. Captions read like a line-up poster or a hype ad-lib (\"FRONT LEFT\", \"BASS FACE\", \"NO SLEEP\").",
  nb: "NIBIRU (Stațiunea NIBIRU in Costinești, \"cea mai mare destinație de distracție din Europa\", 24 June - 5 September). Voice: Romanian, warm and playful, the way nibiru.net talks (\"ULTIMA ZI\", \"PE PLANETĂ\", \"ÎNCĂ O TURĂ\"). Look: pure black, candy pink #FFA0D1, bold uppercase grotesk, neon rides, the Ferris wheel, pink glowing spheres, sunsets over the sea.",
};

/** The fan's voice: their own story, for their own followers, never the festival's marketing. */
function FAN(input: DirectInT) {
  const p = input.personal ?? {};
  const tone = { chill: "chill and warm, a little understated", hype: "excited, lots of energy, but still a person, not an ad", funny: "self-deprecating and funny, inside jokes, tired-but-happy" }[input.tone ?? "chill"];
  return `VOICE: FAN. This is ${p.name ?? "the fan"}'s own story for their own Instagram, not the festival's account.
Write title and captions the way they would type them on a story: lowercase, first person ("we", "me"), short, ${tone}. ${input.festival === "nb" ? "In Romanian, with diacritics, like friends text each other." : "In English, like friends text each other."}
Use what really happened: ${p.crew ? `their crew "${p.crew}"` : "their friends"}${p.members?.length ? ` (${p.members.join(", ")})` : ""}; the sets they saw: ${p.sets?.map((x) => `${x.artist} at ${x.time} on ${x.stage}`).join("; ") || "unknown"}.${p.shotTimes ? ` When each shot was taken: ${Object.entries(p.shotTimes).map(([id, t]) => `${id} at ${t}`).join(", ")}.` : ""}
Never use festival slogans, hashtags, "world's largest", "see you in 2027" or anything a brand would post. Artist names can appear as the fan would mention them (lowercase is fine).`;
}

const SYSTEM = `You are the editor of short vertical festival stories (Instagram/TikTok, 9:16, 15-30 seconds).
You get stills from one person's own photos and videos of the night. Build the best possible reel from them:
- Open on something that sets the place (stage, crowd, sea, sunset). Put the highest-energy shot (hands up, lights, pyro, the drop) on the "drop" role around 40-60% of the way in, then a "peak" or two, then a calm "outro" (friends, sunrise, walking home).
- Skip shots that are blurry, dark beyond use, duplicates, screenshots, or contain anything private (documents, screens with personal info). Say why in a few words.
- Never identify real people by name. Captions describe moments, not people ("FRONT LEFT", "THE DROP", "SUNRISE SWIM"), in the festival's own language and voice (see the festival line), all caps friendly, no emoji. Use Romanian diacritics (ă, â, î, ș, ț) properly.
- beats: 2 for fast hype shots, 4 normal, 8 only for an opening or closing hold. The whole cut should total 32 to 64 beats.
- effect: "flash" or "strobe" for drops, "whip" between movement, "glitch" for night/LED shots, "punch-in" for faces and crowd, "slow-zoom" for intro and outro.
- focusX/focusY: where the subject is, so the renderer can zoom toward it.
- startS for videos: the in-point of the best moment (0 if unsure). The stills you see are taken at the middle of each video.
Write notes like a friendly editor talking to the user about what you saw ("That pyro shot is your drop.").`;

let client: Anthropic | null = null;
export function directorReady(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
}

export async function directWithClaude(input: DirectInT): Promise<EditT> {
  client ??= new Anthropic();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  input.shots.forEach((s, i) => {
    content.push({
      type: "text",
      text: `Shot ${i + 1} · id=${s.id} · ${s.kind}${s.durationS ? ` · ${s.durationS.toFixed(1)} s long` : ""}${s.takenAt ? ` · taken ${s.takenAt}` : ""}`,
    });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: s.image } });
  });
  content.push({
    type: "text",
    text: `Festival: ${BRAND[input.festival]}
Template the user picked: ${input.template}.
${input.crew ? `Their crew is called "${input.crew}".` : ""}${input.day ? ` The story is of ${input.day}.` : ""}
${input.voice === "fan" ? FAN(input) : ""}
Cut the story.`,
  });

  const response = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal") throw new Error("The director declined these shots.");
  if (response.stop_reason === "max_tokens") throw new Error("The director ran out of room.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return sanitize(Edit.parse(JSON.parse(text)), input);
}

/* Keep the model's edit inside what the renderer can play. */
export function sanitize(edit: EditT, input: DirectInT): EditT {
  const ids = new Set(input.shots.map((s) => s.id));
  const seen = new Set<string>();
  const clamp = (v: number, a: number, b: number) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : (a + b) / 2);
  const sequence = edit.sequence
    .filter((s) => ids.has(s.id) && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({
      ...s,
      caption: input.voice === "fan" ? s.caption.slice(0, 44) : s.caption.slice(0, 18).toUpperCase(),
      beats: [2, 4, 8].includes(Math.round(s.beats)) ? Math.round(s.beats) : 4,
      focusX: clamp(s.focusX, 0, 1),
      focusY: clamp(s.focusY, 0, 1),
      startS: Math.max(0, s.startS || 0),
    }));
  if (!sequence.length) throw new Error("The director kept no shots.");
  return {
    ...edit,
    title: input.voice === "fan" ? edit.title.slice(0, 36) : edit.title.slice(0, 22).toUpperCase(),
    subtitle: edit.subtitle.slice(0, 48),
    sequence,
    notes: edit.notes.slice(0, 6),
    hashtags: edit.hashtags.slice(0, 5).map((h) => h.replace(/^#/, "").replace(/\s+/g, "")),
  };
}
