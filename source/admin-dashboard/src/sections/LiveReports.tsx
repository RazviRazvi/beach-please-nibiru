import { useState } from "react";
import { LIVE_KINDS, TEAMS, isDone, type LiveReport } from "../data/live.ts";
import { useApp } from "../store.ts";
import { Icon } from "../ui/icons.tsx";

const STATUS = { open: "New", seen: "Being handled", coming: "Help sent", resolved: "Closed", safe: "Sender is safe" } as const;
export const ago = (t: number, now: number) => { const s = Math.max(0, Math.round((now - t) / 1000)); return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; };
const suggested = (r: LiveReport) => (
  r.kind === "hurt" || r.kind === "someone"
    ? "Medical team"
    : r.kind === "guardian"
      ? (r.u18 ? "Child-safety lead" : "Security team")
      : r.kind === "unsafe" || r.kind === "danger" || r.kind === "chat_report"
        ? "Security team"
        : r.kind === "lost"
          ? "Child-safety lead"
          : "Help team"
);

/** Reports people are sending from the app right now. Shown above the demo queue, whatever the date range is. */
export function LiveReports() {
  const { id, live, liveNow, liveUp, answer, log } = useApp();
  const [notes, setNotes] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const mine = live.filter((r) => r.festival === id);
  const open = mine
    .filter((r) => !isDone(r))
    .sort(
      (a, b) =>
        (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) ||
        (a.kind === "guardian" ? 0 : 1) - (b.kind === "guardian" ? 0 : 1) ||
        a.at - b.at,
    );
  const done = mine.filter(isDone).slice(0, 5);
  const act = async (r: LiveReport, change: { status?: LiveReport["status"]; team?: string; called112?: true }, what: string) => { setBusy(r.id); await answer(r, change, what); setBusy(null); };
  return (
    <section className={`panel livebox${open.length ? " has-open" : ""}`} aria-label="Reports from the app">
      <header><h2>Reports from the app</h2><p>{liveUp ? "Real reports sent from “Report a problem” and Guardian AI in the app. Not demo data." : "The report server isn’t answering. New reports may not arrive."}</p></header>
      {open.length ? <ul className="livelist">{open.map((r) => (
        <li key={r.id} className={`is-${r.status}${r.kind === "guardian" ? " is-guardian" : ""}`}>
          <div className="live-main">
            <div className="live-title-row">
              {r.kind === "guardian" && (
                <span className="tag guardian-badge">
                  <Icon name="shield" />Guardian AI
                </span>
              )}
              <h3>{LIVE_KINDS[r.kind]}</h3>
            </div>
            <p className="live-place">{r.place}</p>
            <p className="live-meta">
              <code>{r.code}</code>
              <span>{ago(r.at, liveNow)}</span>
              {r.kind === "guardian" && <span className="tag critical"><Icon name="alert" />Urgent · AI Stopped Chat</span>}
              <span className={`tag ${r.status === "open" ? "critical" : ""}`}>{r.status === "open" && <Icon name="alert" />}{STATUS[r.status]}{r.status === "coming" && r.team ? `: ${r.team}` : ""}</span>
              {r.called112 && <span className="tag">112 called</span>}
              {r.u18 && <span className="tag">Under 18</span>}
            </p>
            {r.note && (r.u18 && !notes[r.id]
              ? <button className="btn sm" onClick={() => { setNotes({ ...notes, [r.id]: true }); log("Opened an Under 18 note", `Live report ${r.code}`); }}>Show the note (logged)</button>
              : <p className="live-note">“{r.note}”</p>)}
          </div>
          <div className="live-acts">
            {r.status === "open" && <button className="btn" disabled={busy === r.id} onClick={() => act(r, { status: "seen" }, "Took a live report")}>I’m on it</button>}
            <label><span>Send</span><select aria-label={`Send a team for ${r.code}`} disabled={busy === r.id} value="" onChange={(e) => act(r, { status: "coming", team: e.target.value }, `Sent the ${e.target.value.toLowerCase()}`)}><option value="" disabled>{r.status === "coming" ? "Change team" : "Choose team"}</option>{[...TEAMS].sort((a, b) => (a === suggested(r) ? -1 : b === suggested(r) ? 1 : 0)).map((t) => <option key={t} value={t}>{t}{t === suggested(r) ? " (suggested)" : ""}</option>)}</select></label>
            <button className="btn" disabled={busy === r.id || r.called112} onClick={() => act(r, { called112: true }, "Marked 112 as called")}>{r.called112 ? "112 called" : "I’ve called 112"}</button>
            <button className="btn quiet" disabled={busy === r.id} onClick={() => act(r, { status: "resolved" }, "Closed a live report")}>Close</button>
          </div>
        </li>
      ))}</ul> : <p className="empty">No open reports from the app.</p>}
      {done.length > 0 && <ul className="livedone">{done.map((r) => <li key={r.id}><code>{r.code}</code>{r.kind === "guardian" && <span className="tag guardian-badge">Guardian AI</span>}<span>{LIVE_KINDS[r.kind]} · {r.place}</span><em>{STATUS[r.status]}, {ago(r.changed, liveNow)}</em></li>)}</ul>}
      <p className="fine">The app shows your answer within a few seconds. This page can’t phone anyone: call 112 yourself, then mark it here.</p>
    </section>
  );
}
