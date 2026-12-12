/* Claude for the Artist Studio: ranks fan clips (and flags privacy problems) and writes the post copy. */
import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { z } from "zod";
import { directorReady } from "./director.ts";

let client: Anthropic | null = null;
const MODEL = "claude-opus-5-5";

async function ask<T>(system: string, content: Anthropic.Beta.BetaContentBlockParam[], schema: Record<string, unknown>, parse: (j: unknown) => T): Promise<T> {
  client ??= new Anthropic();
  const r = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content }],
  });
  if (r.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (r.stop_reason === "max_tokens") throw new Error("Claude ran out of room.");
  return parse(JSON.parse(r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")));
}

const ReviewIn = z.object({
  artist: z.string().max(80),
  festival: z.enum(["bp", "nb"]),
  clips: z.array(z.object({ id: z.string().max(60), kind: z.enum(["photo", "video"]), image: z.string().max(400_000), label: z.string().max(80).optional() })).min(1).max(24),
});
const Review = z.object({
  reviews: z.array(
    z.object({
      id: z.string(),
      energy: z.number(),
      singalong: z.number(),
      frontRow: z.number(),
      dropMoment: z.number(),
      faces: z.enum(["none", "crowd", "few", "closeup"]),
      privacy: z.boolean(),
      usable: z.boolean(),
      note: z.string(),
    }),
  ),
});
const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reviews"],
  properties: {
    reviews: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "energy", "singalong", "frontRow", "dropMoment", "faces", "privacy", "usable", "note"],
        properties: {
          id: { type: "string" },
          energy: { type: "number", description: "0-1, how loud and alive the moment looks (lights, hands up, pyro, jumping)" },
          singalong: { type: "number", description: "0-1, how likely the crowd is singing along (open mouths, phones up, arms around each other)" },
          frontRow: { type: "number", description: "0-1, how close to the stage the camera is" },
          dropMoment: { type: "number", description: "0-1, how much this looks like the peak or the drop (pyro, confetti, strobe, everyone jumping)" },
          faces: { type: "string", enum: ["none", "crowd", "few", "closeup"], description: "How prominent identifiable faces of other people are" },
          privacy: { type: "boolean", description: "true if anything private is visible: a document, a readable screen, a licence plate, a child in close-up" },
          usable: { type: "boolean", description: "false if too dark, too blurry, or not from the festival" },
          note: { type: "string", description: "max 60 characters, what is good or wrong about it" },
        },
      },
    },
  },
};

const CopyIn = z.object({
  artist: z.string().max(80),
  festival: z.enum(["bp", "nb"]),
  song: z.string().max(120).optional(),
  released: z.boolean().optional(),
  releaseDate: z.string().max(40).optional(),
  linkUrl: z.string().max(400).optional(),
  cut: z.string().max(40),
  format: z.string().max(40),
  lengthS: z.number(),
  fans: z.array(z.string().max(40)).max(10).optional(),
  performedBest: z.string().max(200).optional(),
});
const Copy = z.object({
  variants: z.array(z.object({ id: z.string(), platform: z.enum(["tiktok", "instagram"]), hookLine: z.string(), caption: z.string(), hashtags: z.array(z.string()) })),
});
const COPY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["variants"],
  properties: {
    variants: {
      type: "array",
      description: "Exactly 4: two for TikTok and two for Instagram, each with a different angle",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "platform", "hookLine", "caption", "hashtags"],
        properties: {
          id: { type: "string", description: "short slug of the angle, e.g. hook-first, pov, crowd-pride, release" },
          platform: { type: "string", enum: ["tiktok", "instagram"] },
          hookLine: { type: "string", description: "On-screen text for the first second, max 40 characters" },
          caption: { type: "string", description: "The post caption, max 220 characters, in the artist's voice, credits the fans" },
          hashtags: { type: "array", items: { type: "string" }, description: "3 to 6, without #" },
        },
      },
    },
  },
};
const FEST = {
  bp: "Beach, Please! 2026 (Costinești, Romania, \"the world's largest hip-hop festival\"); English, hip-hop voice",
  nb: "NIBIRU (Stațiunea NIBIRU, Costinești); Romanian, warm and playful, nibiru.net's voice",
};

export const artistAi = new Hono();

artistAi.post("/review", async (c) => {
  const parsed = ReviewIn.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "bad_request" }, 400);
  if (!directorReady()) return c.json({ error: "no_ai" }, 503);
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const x of parsed.data.clips) {
    content.push({ type: "text", text: `Clip id=${x.id} · ${x.kind}${x.label ? ` · ${x.label}` : ""}` });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: x.image } });
  }
  content.push({ type: "text", text: `These are stills from real fans' clips of ${parsed.data.artist}'s set at ${FEST[parsed.data.festival]}. Rate every clip.` });
  try {
    const out = await ask(
      "You review fan-filmed festival clips for an artist's social team. Be strict and specific. Never identify people. Flag privacy problems; a clip with privacy: true must not be posted.",
      content,
      REVIEW_SCHEMA,
      (j) => Review.parse(j),
    );
    return c.json({ ...out, source: "claude" });
  } catch (e) {
    return c.json({ error: "ai", message: e instanceof Error ? e.message : "failed" }, 502);
  }
});

artistAi.post("/copy", async (c) => {
  const parsed = CopyIn.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "bad_request" }, 400);
  if (!directorReady()) return c.json({ error: "no_ai" }, 503);
  const d = parsed.data;
  const text = `Artist: ${d.artist}. Festival: ${FEST[d.festival]}.
Song: ${d.song ?? "unknown"}${d.released === false ? ` (unreleased, out ${d.releaseDate ?? "soon"}${d.linkUrl ? `, pre-save at ${d.linkUrl}` : ""})` : d.linkUrl ? ` (stream at ${d.linkUrl})` : ""}.
The video: a ${d.lengthS}-second ${d.cut} cut made from real fans' clips, format "${d.format}".
Fans to credit: ${d.fans?.length ? d.fans.map((f) => "@" + f).join(", ") : "none gave a handle; thank 'the crowd'"}.
${d.performedBest ? `What has performed best so far: ${d.performedBest}.` : ""}
Write the post copy.`;
  try {
    const out = await ask(
      "You write short-form social copy for a music artist's TikTok and Instagram, posting real fans' festival clips. Sound like the artist, not a brand. Always credit the fans who filmed it. Never invent facts about the artist, chart positions or numbers. No emoji spam (one or two at most).",
      [{ type: "text", text }],
      COPY_SCHEMA,
      (j) => Copy.parse(j),
    );
    return c.json({ ...out, source: "claude" });
  } catch (e) {
    return c.json({ error: "ai", message: e instanceof Error ? e.message : "failed" }, 502);
  }
});
