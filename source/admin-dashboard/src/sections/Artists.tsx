import { useState } from "react";
import { demoUgc } from "../sim/ugc-demo.ts";
import type { ChallengeRow, ClipRow, ClipStatus, PostRow, TrackRow } from "../data/types.ts";
import { useApp } from "../store.ts";
import { Icon } from "../ui/icons.tsx";
import { int, plural } from "../ui/format.ts";
import { Kpi, Kpis, Note, Seg, StatusTag, TablePanel, type TableDef } from "../ui/kit.tsx";

const WORD: Record<ClipStatus, string> = { new: "Waiting", approved: "Approved", featured: "Posted", rejected: "Declined" };
export function Artists() {
  const { id, m, clock, range, ugc, ugcChecked, go } = useApp();
  const [want, setWant] = useState<"live" | "demo">("live");
  const [span, setSpan] = useState<"all" | "range">("all");
  const [status, setStatus] = useState<ClipStatus | "all">("all");
  const live = want === "live" && !!ugc?.live;
  const data = live ? ugc! : demoUgc(m), source = live ? "live" : undefined;
  const days = new Set(m.f.days.filter((d) => (span === "all" || (d.date >= range.from && d.date <= range.to)) && (live || d.date <= clock.date)).map((d) => d.id));
  const fest = data.clips.filter((c) => c.festival === id);
  const clips = fest.filter((c) => (c.dayId ? days.has(c.dayId) : true));
  const ok = clips.filter((c) => c.consent === "given");
  const n = (s: ClipStatus) => ok.filter((c) => c.status === s).length;
  const gone = clips.filter((c) => c.consent === "withdrawn").length;
  const shown = clips.filter((c) => status === "all" || (c.status === status && c.consent === "given"));
  const order: Record<ClipStatus, number> = { new: 0, approved: 1, featured: 2, rejected: 3 };
  const clipDef: TableDef<ClipRow> = { name: "Fan clips", source, rows: shown, id: (c) => c.id, cols: [
    { key: "kind", head: "Clip", noSort: true, width: "64px", value: (c) => c.kind, cell: (c) => <span className="thumb">{c.media ? <img src={c.media} alt={`Demo ${c.kind} for ${c.artist}`} loading="lazy" /> : <Icon name={c.kind} />}</span> },
    { key: "artist", head: "For artist", value: (c) => c.artist, cell: (c) => <><b>{c.artist}</b><small>{c.stage}</small></> },
    { key: "when", head: "Taken", value: (c) => `${c.day} ${c.time}`.trim() || "–" , sort: (c) => `${c.dayId}${Number(c.time.slice(0, 2)) < 12 ? "z" : ""}${c.time}` },
    { key: "fan", head: "Fan", value: (c) => c.fan, cell: (c) => <code>{c.fan}</code> },
    { key: "song", head: "Song", value: (c) => c.song || "–" },
    { key: "consent", head: "Fan’s consent", value: (c) => (c.consent === "given" ? "Given, can withdraw" : "Withdrawn"), cell: (c) => (c.consent === "given" ? <span className="tag good"><Icon name="check" />Given</span> : <span className="tag critical"><Icon name="x" />Withdrawn</span>) },
    { key: "status", head: "Status", value: (c) => (c.consent === "withdrawn" ? "Removed" : WORD[c.status]), sort: (c) => order[c.status], cell: (c) => (c.consent === "withdrawn" ? <span className="tag none"><Icon name="x" />Removed</span> : <StatusTag s={c.status} />) },
  ] };
  const posts = data.posts.filter((p) => p.festival === id || p.festival === null), challenges = data.challenges.filter((c) => c.festival === id);
  const postDef: TableDef<PostRow> = { name: "Posts made from fan clips", source, rows: posts, id: (p) => p.id, cols: [{ key: "a", head: "Artist", value: (p) => p.artist, cell: (p) => <b>{p.artist}</b> }, { key: "p", head: "Where", value: (p) => (p.platform === "tiktok" ? "TikTok" : "Instagram") }, { key: "c", head: "Clips", num: true, value: (p) => p.clips }, { key: "l", head: "Length (s)", num: true, value: (p) => p.lengthS }, { key: "v", head: "Views (simulated)", num: true, value: (p) => p.views }, { key: "s", head: "State", value: (p) => (p.status === "published" ? "Published" : "Recorded, not sent") }] };
  const chDef: TableDef<ChallengeRow> = { name: "Song challenges", source, rows: challenges, id: (c) => c.id, cols: [{ key: "a", head: "Artist", value: (c) => c.artist, cell: (c) => <b>{c.artist}</b> }, { key: "p", head: "Challenge", value: (c) => c.prompt }, { key: "e", head: "Entries", num: true, value: (c) => c.entries }] };
  const trDef: TableDef<TrackRow> = { name: "Song catalogue", source, rows: data.tracks, id: (t) => t.id, cols: [{ key: "a", head: "Artist", value: (t) => t.artist, cell: (t) => <b>{t.artist}</b> }, { key: "t", head: "Song", value: (t) => t.title }, { key: "r", head: "Release", value: (t) => (t.released ? "Out" : "Coming up") }] };
  const hiddenByDate = fest.length - clips.length;

  return (
    <>
      <div className="cv-callout">
        <div className="cv-callout-icon" aria-hidden="true"><Icon name="vision" /></div>
        <div className="cv-callout-copy">
          <b>Vision AI · Next-Gen Artist Moments Studio</b>
          <span>Auto-track performers &amp; export 9:16 HUD reels</span>
        </div>
        <button className="btn primary" onClick={() => go("vision")}>
          <Icon name="sparkles" />
          <span>Open Vision AI</span>
        </button>
      </div>
      <div className={`source ${live ? "is-live" : ""}`} role="status">
        <i aria-hidden="true" />
        <p>{ugc === null ? "Checking the fan clip server…" : live ? <><b>Live from the fan clip server.</b> Clips, posts, challenges and songs as stored there now. Checked at {ugcChecked}.</> : ugc.live ? <><b>Demo data, by your choice.</b> The fan clip server is running.</> : <><b>Demo data.</b> The fan clip server on port 8787 is not running, so these clips are made up. Checked at {ugcChecked}.</>}</p>
        <Seg label="Data source" value={live ? "live" : "demo"} onChange={setWant} options={[{ id: "live", name: "Live", disabled: !ugc?.live }, { id: "demo", name: "Demo" }]} />
      </div>
      <Kpis>
        <Kpi label="Waiting for review" value={int(n("new"))} note={`${plural(clips.length, "clip")} in all`} />
        <Kpi label="Approved" value={int(n("approved"))} note="Ready for the artist to use" />
        <Kpi label="Posted" value={int(n("featured"))} note="Used in an artist post" />
        <Kpi label="Declined" value={int(n("rejected"))} note="Not used" />
        <Kpi label="Consent withdrawn" value={live ? "–" : int(gone)} note={live ? "The app deletes these, so none are left to count" : "Clip removed, never used"} />
      </Kpis>
      <TablePanel title="Fan clips" className="clips" note="Sending a clip is the fan’s consent, and they can withdraw it at any time." def={clipDef} sort={{ key: "status", desc: false }} page={10} rowClass={(c) => (c.consent === "withdrawn" ? "dim" : "")}
        empty={live ? (hiddenByDate ? `No clips on the selected dates. ${plural(hiddenByDate, "clip")} on other days.` : `No fan has sent a clip from ${m.f.name} yet. Switch to Demo to see this section filled in.`) : "No clips on these dates."}
        filters={<><Seg label="Days" value={span} onChange={setSpan} options={[{ id: "all", name: "All days" }, { id: "range", name: "Selected dates" }]} /><Seg label="Status" value={status} onChange={setStatus} options={[{ id: "all", name: "All", count: clips.length }, { id: "new", name: "Waiting", count: n("new") }, { id: "approved", name: "Approved", count: n("approved") }, { id: "featured", name: "Posted", count: n("featured") }, { id: "rejected", name: "Declined", count: n("rejected") }]} /></>} />
      <Note icon="lock">This page only reads. Artists review clips in their own studio. Fans appear under a made-up handle, and a picture is shown only when the app marks the clip as demo.</Note>
      <div className="grid three">
        <TablePanel title="Posts made from fan clips" def={postDef} page={6} empty="No posts yet." />
        <TablePanel title="Song challenges" def={chDef} page={6} empty="No open challenges." />
        <TablePanel title="Song catalogue" note={live ? "All artists, both festivals" : undefined} def={trDef} page={6} empty="No songs yet." />
      </div>
    </>
  );
}
