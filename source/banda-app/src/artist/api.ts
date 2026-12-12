/* The client side of server/ugc.ts and server/artistai.ts. */
export type Song = { trackId?: string; title: string; offsetS?: number; confidence?: number };
export type Clip = {
  id: string; submissionId: string; createdAt: number; festival: "bp" | "nb"; artist: string; setId?: string; stage?: string; day?: string; time?: string;
  fanName: string; fanHandle?: string; challengeId?: string; demo?: boolean; kind: "photo" | "video"; label?: string; durationS?: number; song?: Song;
  stats?: Record<string, number>; file: string; story?: string; status: "new" | "approved" | "featured" | "rejected"; review?: Review;
};
export type Review = { energy: number; singalong: number; frontRow: number; dropMoment: number; faces: "none" | "crowd" | "few" | "closeup"; privacy: boolean; usable: boolean; note: string; source: "claude" | "device" };
export type Track = { id: string; artist: string; title: string; lrc?: string; released: boolean; releaseDate?: string; linkUrl?: string; color?: string; demo?: boolean; file: string; createdAt: number };
export type Challenge = { id: string; festival: "bp" | "nb"; artist: string; setId?: string; trackId?: string; songTitle?: string; prompt: string; prize?: string; endsAt?: number; createdAt: number; entries?: number; board?: { fan: string; clips: number; featured: number }[] };
export type Metrics = { simulated: boolean; views: number; likes: number; shares: number; soundUses: number; streamsLift: number; completion: number };
export type Post = { id: string; artist: string; platform: "tiktok" | "instagram"; caption: string; clipIds: string[]; cut: string; variant: string; lengthS: number; collab?: string[]; trackId?: string; createdAt: number; file?: string; status: "simulated" | "published"; note: string; metrics: Metrics };
export type CopyVariant = { id: string; platform: "tiktok" | "instagram"; hookLine: string; caption: string; hashtags: string[] };

const J = async <T>(r: Response): Promise<T> => {
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j as { message?: string }).message || (j as { error?: string }).error || `HTTP ${r.status}`), { status: r.status, body: j });
  return j as T;
};

export const clipUrl = (c: Clip, which: "media" | "story" = "media") => `/api/ugc/clips/${c.id}/${which === "media" ? c.file : c.story}`;
export const trackUrl = (t: Track) => `/api/ugc/catalog/${t.id}/${t.file}`;
export const postUrl = (p: Post) => (p.file ? `/api/ugc/posts/${p.id}/${p.file}` : undefined);

export const api = {
  clips: (artist?: string, festival?: string) => fetch(`/api/ugc/clips?${new URLSearchParams({ ...(artist ? { artist } : {}), ...(festival ? { festival } : {}) })}`).then((r) => J<{ clips: Clip[] }>(r)),
  sendClips: (form: FormData) => fetch("/api/ugc/clips", { method: "POST", body: form }).then((r) => J<{ submissionId: string; revokeToken: string; clips: Clip[] }>(r)),
  withdraw: (submissionId: string, token: string) => fetch(`/api/ugc/submissions/${submissionId}`, { method: "DELETE", headers: { "x-revoke-token": token } }).then((r) => J<{ ok: true }>(r)),
  submission: (submissionId: string) => fetch(`/api/ugc/submissions/${submissionId}`).then((r) => J<{ id: string; statuses: { id: string; status: Clip["status"] }[] }>(r)),
  setStatus: (id: string, status: Clip["status"]) => fetch(`/api/ugc/clips/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) }).then((r) => J<{ clip: Clip }>(r)),
  saveSong: (id: string, song: Song) => fetch(`/api/ugc/clips/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ song }) }).then((r) => J<{ clip: Clip }>(r)),
  saveReview: (id: string, review: Review) => fetch(`/api/ugc/clips/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ review }) }).then((r) => J<{ clip: Clip }>(r)),
  catalog: (artist?: string) => fetch(`/api/ugc/catalog${artist ? `?artist=${encodeURIComponent(artist)}` : ""}`).then((r) => J<{ tracks: Track[] }>(r)),
  addTrack: (form: FormData) => fetch("/api/ugc/catalog", { method: "POST", body: form }).then((r) => J<{ track: Track }>(r)),
  updateTrack: (id: string, patch: Partial<Track>) => fetch(`/api/ugc/catalog/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) }).then((r) => J<{ track: Track }>(r)),
  removeTrack: (id: string) => fetch(`/api/ugc/catalog/${id}`, { method: "DELETE" }).then((r) => J<{ ok: true }>(r)),
  challenges: (festival?: string) => fetch(`/api/ugc/challenges${festival ? `?festival=${festival}` : ""}`).then((r) => J<{ challenges: Challenge[] }>(r)),
  addChallenge: (c: Omit<Challenge, "id" | "createdAt">) => fetch("/api/ugc/challenges", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }).then((r) => J<{ challenge: Challenge }>(r)),
  removeChallenge: (id: string) => fetch(`/api/ugc/challenges/${id}`, { method: "DELETE" }).then((r) => J<{ ok: true }>(r)),
  connections: () => fetch("/api/ugc/connections").then((r) => J<Record<"tiktok" | "instagram", { connected: boolean; needs: string }>>(r)),
  posts: (artist?: string) => fetch(`/api/ugc/posts${artist ? `?artist=${encodeURIComponent(artist)}` : ""}`).then((r) => J<{ posts: Post[] }>(r)),
  post: (form: FormData) => fetch("/api/ugc/posts", { method: "POST", body: form }).then((r) => J<{ post: Post }>(r)),
  health: () => fetch("/api/health", { cache: "no-store" }).then((r) => J<{ ok: boolean; ai: boolean }>(r)),
  review: (body: { artist: string; festival: "bp" | "nb"; clips: { id: string; kind: "photo" | "video"; image: string; label?: string }[] }) =>
    fetch("/api/artist/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => J<{ reviews: (Omit<Review, "source"> & { id: string })[]; source: "claude" }>(r)),
  copy: (body: Record<string, unknown>) => fetch("/api/artist/copy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => J<{ variants: CopyVariant[]; source: "claude" }>(r)),
};
