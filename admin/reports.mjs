import { createHash, randomInt, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
// src/data/live.ts
const LIVE_KINDS = {
	hurt: "Hurt or ill",
	someone: "Someone needs medical help",
	unsafe: "Feels unsafe or harassed",
	danger: "Fire, crowd crush or other danger",
	lost: "Separated from a child, friend or family",
	guardian: "Guardian AI · Chat stopped",
	chat_report: "Chat user reported",
	other: "Something else is wrong"
};
const TEAMS = [
	"Medical team",
	"Security team",
	"Help team",
	"Child-safety lead"
];
const isDone = (r) => r.status === "resolved" || r.status === "safe";
// tools/live-reports.ts
const DIR = "data";
const FILE = `${DIR}/live-reports.json`;
const MAX = 500;
let list$1 = null;
function all() {
	if (list$1) return list$1;
	try {
		list$1 = JSON.parse(readFileSync(FILE, "utf8"));
	} catch {
		list$1 = [];
	}
	return list$1;
}
function keep() {
	mkdirSync(DIR, { recursive: true });
	writeFileSync(`${FILE}.tmp`, JSON.stringify(list$1));
	renameSync(`${FILE}.tmp`, FILE);
}
const CHARS = "ACDEFHJKMNPRTWXY34679";
const newCode = () => {
	for (;;) {
		const c = Array.from({ length: 4 }, () => CHARS[randomInt(21)]).join("");
		if (!all().some((r) => r.code === c && !isDone(r))) return c;
	}
};
const text = (v, max) => typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "";
const forPhone = ({ id, code, status, team, called112 }) => ({
	id,
	code,
	status,
	team,
	called112
});
const forDesk = ({ key: _key, ...r }) => r;
async function body(req) {
	let s = "";
	for await (const chunk of req) {
		s += chunk;
		if (s.length > 4e3) throw new Error("too long");
	}
	const v = JSON.parse(s || "{}");
	if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not an object");
	return v;
}
const middleware$1 = async (req, res, next) => {
	const url = (req.url ?? "").split("?")[0];
	if (url !== "/live/reports" && !url.startsWith("/live/reports/")) return next();
	const origin = req.headers.origin, own = !origin || origin === `http://${req.headers.host}`;
	const phone = !!origin && (origin === "null" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
	if (phone) {
		res.setHeader("access-control-allow-origin", origin);
		res.setHeader("vary", "origin");
		res.setHeader("access-control-allow-headers", "content-type");
		res.setHeader("access-control-allow-methods", "GET, POST");
	}
	const send = (code, v) => {
		res.statusCode = code;
		res.setHeader("content-type", "application/json");
		res.setHeader("cache-control", "no-store");
		res.end(JSON.stringify(v));
	};
	if (!own && !phone) return send(403, { error: "origin" });
	if (req.method === "OPTIONS") {
		res.statusCode = 204;
		res.end();
		return;
	}
	const part = url.slice(13).split("/").filter(Boolean), get = req.method === "GET", post = req.method === "POST";
	try {
		if (get && !part.length) return own ? send(200, all().map(forDesk)) : send(403, { error: "dashboard only" });
		if (post && !part.length) {
			const b = await body(req), key = text(b.key, 40), kind = text(b.kind, 20), place = text(b.place, 60);
			if (key.length < 8 || !Object.hasOwn(LIVE_KINDS, kind) || !place) return send(400, { error: "incomplete" });
			const again = all().find((r) => r.key === key);
			if (again) return send(200, forPhone(again));
			const now = Date.now();
			const r = {
				id: randomUUID(),
				key,
				code: newCode(),
				festival: b.festival === "nb" ? "nb" : "bp",
				u18: b.u18 === true,
				kind,
				place,
				note: text(b.note, 400),
				at: now,
				status: "open",
				team: null,
				called112: false,
				changed: now
			};
			all().unshift(r);
			while (all().length > MAX) {
				const i = all().findLastIndex(isDone);
				if (i < 0) break;
				all().splice(i, 1);
			}
			keep();
			return send(201, forPhone(r));
		}
		if (post && part[0] === "clear" && part.length === 1) {
			if (!own) return send(403, { error: "dashboard only" });
			list$1 = [];
			keep();
			return send(200, []);
		}
		const r = all().find((x) => x.id === part[0]);
		if (!r) return send(404, { error: "unknown report" });
		if (get && part.length === 1) return send(200, forPhone(r));
		if (post && part[1] === "safe" && part.length === 2) {
			if (!isDone(r)) {
				r.status = "safe";
				r.changed = Date.now();
				keep();
			}
			return send(200, forPhone(r));
		}
		if (post && part.length === 1) {
			if (!own) return send(403, { error: "dashboard only" });
			const b = await body(req), status = b.status;
			if (r.status === "safe") return send(409, { error: "called off by the sender" });
			if (status !== void 0 && ![
				"open",
				"seen",
				"coming",
				"resolved"
			].includes(status)) return send(400, { error: "status" });
			if (b.team !== void 0 && !TEAMS.includes(b.team)) return send(400, { error: "team" });
			if (status) r.status = status;
			if (typeof b.team === "string") r.team = b.team;
			if (b.called112 === true) {
				r.called112 = true;
				if (r.status === "open") r.status = "seen";
			}
			r.changed = Date.now();
			keep();
			return send(200, forDesk(r));
		}
		return send(405, { error: "method" });
	} catch {
		return send(400, { error: "bad request" });
	}
};
const liveReports = () => ({
	name: "banda-live-reports",
	configureServer(s) {
		s.middlewares.use(middleware$1);
	},
	configurePreviewServer(s) {
		s.middlewares.use(middleware$1);
	}
});
// tools/ugc-bridge.ts
const API = process.env.BANDA_API ?? "http://localhost:8787";
const alias = (key) => "fan_" + createHash("sha256").update("banda-admin:" + key).digest("hex").slice(0, 5);
async function get(path) {
	const r = await fetch(`${API}/api/ugc/${path}`, { signal: AbortSignal.timeout(2e3) });
	if (!r.ok) throw new Error(`${path}: ${r.status}`);
	return await r.json();
}
async function load() {
	const [c, p, ch, t] = await Promise.all([
		get("clips"),
		get("posts"),
		get("challenges"),
		get("catalog")
	]);
	const clips = c.clips.map((x) => ({
		id: x.id,
		artist: x.artist,
		stage: x.stage ?? "",
		day: x.day ?? "",
		dayId: /^[sn]_([dn]\d+)_/.exec(x.setId ?? "")?.[1] ?? null,
		time: x.time ?? "",
		fan: alias(x.fanHandle || x.submissionId),
		kind: x.kind,
		song: x.song?.title ?? "",
		status: x.status,
		consent: "given",
		demo: !!x.demo,
		festival: x.festival,
		media: x.demo && x.kind === "photo" ? `/live/media/${x.id}/${x.file}` : null
	}));
	const where = new Map(clips.map((x) => [x.id, x.festival]));
	return {
		live: true,
		clips,
		posts: p.posts.map((x) => ({
			id: x.id,
			artist: x.artist,
			platform: x.platform,
			clips: x.clipIds.length,
			lengthS: x.lengthS,
			status: x.status,
			views: x.metrics?.views ?? 0,
			festival: x.clipIds.map((i) => where.get(i)).find(Boolean) ?? null
		})),
		challenges: ch.challenges.map((x) => ({
			id: x.id,
			artist: x.artist,
			prompt: x.prompt,
			entries: x.entries ?? 0,
			festival: x.festival
		})),
		tracks: t.tracks.map((x) => ({
			id: x.id,
			artist: x.artist,
			title: x.title,
			released: !!x.released,
			demo: !!x.demo
		}))
	};
}
const middleware = async (req, res, next) => {
	const url = (req.url ?? "").split("?")[0];
	if (!url.startsWith("/live/")) return next();
	if (req.method !== "GET") {
		res.statusCode = 405;
		res.end();
		return;
	}
	if (url === "/live/ugc") {
		let body;
		try {
			body = await load();
		} catch {
			body = {
				live: false,
				clips: [],
				posts: [],
				challenges: [],
				tracks: []
			};
		}
		res.setHeader("content-type", "application/json");
		res.setHeader("cache-control", "no-store");
		res.end(JSON.stringify(body));
		return;
	}
	const m = /^\/live\/media\/(clip_[a-z0-9]+)\/(media\.(?:webp|jpe?g|png))$/.exec(url);
	if (m) try {
		if ((await get("clips")).clips.some((x) => x.id === m[1] && x.demo)) {
			const r = await fetch(`${API}/api/ugc/clips/${m[1]}/${m[2]}`, { signal: AbortSignal.timeout(4e3) });
			if (r.ok) {
				res.setHeader("content-type", r.headers.get("content-type") ?? "image/webp");
				res.setHeader("cache-control", "private, max-age=600");
				res.end(Buffer.from(await r.arrayBuffer()));
				return;
			}
		}
	} catch {}
	res.statusCode = 404;
	res.end();
};
const ugcBridge = () => ({
	name: "banda-ugc-bridge",
	configureServer(s) {
		s.middlewares.use(middleware);
	},
	configurePreviewServer(s) {
		s.middlewares.use(middleware);
	}
});
// entry.ts
const list = [];
for (const p of [liveReports(), ugcBridge()]) p.configurePreviewServer({ middlewares: { use: (f) => list.push(f) } });
const middlewares = list;
export { middlewares };
