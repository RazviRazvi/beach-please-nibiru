import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import Anthropic from "@anthropic-ai/sdk";
import { DirectIn, directWithClaude, directorReady } from "./director.ts";
import { ugc } from "./ugc.ts";
import { artistAi } from "./artistai.ts";

const app = new Hono();

app.get("/api/health", (c) => c.json({ ok: true, ai: directorReady() }));

app.post("/api/story/direct", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad_json" }, 400);
  }
  const parsed = DirectIn.safeParse(body);
  if (!parsed.success) return c.json({ error: "bad_request" }, 400);
  if (!directorReady()) return c.json({ error: "no_ai", message: "No Claude credentials on the server; the phone uses its on-device director." }, 503);
  const t0 = Date.now();
  try {
    const edit = await directWithClaude(parsed.data);
    console.log(`[director] ${parsed.data.shots.length} shots -> ${edit.sequence.length} cut in ${Date.now() - t0} ms`);
    return c.json({ edit, source: "claude" });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return c.json({ error: "auth", message: "Claude credentials were rejected." }, 503);
    if (err instanceof Anthropic.RateLimitError) return c.json({ error: "rate", message: "Claude is busy, try again." }, 503);
    if (err instanceof Anthropic.APIError) {
      console.error("[director] API", err.status, err.message);
      return c.json({ error: "api", message: err.message }, 502);
    }
    console.error("[director]", err);
    return c.json({ error: "director", message: err instanceof Error ? err.message : "failed" }, 502);
  }
});

app.route("/api/ugc", ugc);
app.route("/api/artist", artistAi);

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "./dist" }));
  app.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.API_PORT || (process.env.NODE_ENV === "production" ? process.env.PORT : 0) || 8787);
serve({ fetch: app.fetch, port });
console.log(`[api] http://localhost:${port}  ·  Claude director: ${directorReady() ? "on" : "off (on-device fallback)"}`);
