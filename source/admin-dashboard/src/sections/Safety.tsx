import { useMemo, useState } from "react";
import { OUTCOMES, OUTCOMES_U18, reports, reportTime, type Report, type Status } from "../sim/reports.ts";
import { dateInfo, daysBetween } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Bars } from "../ui/charts.tsx";
import { int, pct, plural } from "../ui/format.ts";
import { Icon } from "../ui/icons.tsx";
import { LiveReports } from "./LiveReports.tsx";
import { ExportButton, Kpi, Kpis, Note, Panel, Seg, StatusTag, type TableDef } from "../ui/kit.tsx";

export function Safety() {
  const { id, m, clock, range, saved, update, log, toast } = useApp();
  const [queue, setQueue] = useState<"adult" | "u18">("adult");
  const [status, setStatus] = useState<Status | "all">("open");
  const [picked, setPicked] = useState<string | null>(null);
  const [page, setPage] = useState(10);
  const list = useMemo(() => reports(m, range, clock, saved.triage), [m, range, clock, saved.triage]);
  const mine = list.filter((r) => r.u18 === (queue === "u18"));
  const n = (s: Status, of = mine) => of.filter((r) => r.status === s).length;
  const shown = mine.filter((r) => status === "all" || r.status === status).sort((a, b) => (a.status !== "resolved" && b.status !== "resolved" && a.priority !== b.priority ? (a.priority === "high" ? -1 : 1) : 0));
  const sel = shown.find((r) => r.id === picked) ?? shown[0] ?? null;
  const when = (r: Report) => `${dateInfo(r.date, m.f).tick}, ${reportTime(r)}`;
  const wait = (r: Report) => { const t = daysBetween(r.date, clock.date) * 1440 + clock.min - r.min; return t < 60 ? `${t} min` : t < 1440 ? `${Math.floor(t / 60)} h ${t % 60} min` : plural(Math.floor(t / 1440), "day"); };
  const set = (r: Report, s: Status, outcome: string | null = null) => {
    update((x) => ({ ...x, triage: { ...x.triage, [`${id}:${r.id}`]: { status: s, outcome, owner: s === "open" ? null : "you" } } }));
    log(s === "review" ? "Started a review" : s === "resolved" ? "Resolved a report" : "Reopened a report", outcome ? `${r.id}: ${outcome.toLowerCase()}` : r.id);
    toast(s === "review" ? `${r.id} is in review` : s === "resolved" ? `${r.id} resolved: ${outcome!.toLowerCase()}` : `${r.id} reopened`);
    const rest = shown.filter((x) => x.id !== r.id);
    setPicked(status === "all" || status === s ? r.id : rest[0]?.id ?? null);
  };
  const def: TableDef<Report> = { name: queue === "u18" ? "Under 18 reports" : "Reports", rows: shown, id: (r) => r.id, cols: [
    { key: "id", head: "Case", value: (r) => r.id }, { key: "w", head: "Reported", value: when }, { key: "s", head: "Where", value: (r) => r.surface }, { key: "r", head: "Reason", value: (r) => r.reason }, { key: "p", head: "Priority", value: (r) => r.priority }, { key: "st", head: "Status", value: (r) => r.status }, { key: "o", head: "Outcome", value: (r) => r.outcome ?? "" },
    ...(queue === "adult" ? [{ key: "h", head: "Handle (made up)", value: (r: Report) => r.handle ?? "" }, { key: "t", head: "Times reported", num: true, value: (r: Report) => r.times }] : [])] };
  const reasons = [...mine.reduce((map, r) => map.set(r.reason, (map.get(r.reason) ?? 0) + 1), new Map<string, number>())].map(([name, value]) => ({ id: name, name, value }));
  const reasonDef: TableDef<(typeof reasons)[number]> = { name: "Reports by reason", rows: reasons, id: (r) => r.id, cols: [{ key: "n", head: "Reason", value: (r) => r.name }, { key: "v", head: "Reports", num: true, value: (r) => r.value }] };
  const adults = list.filter((r) => !r.u18), kids = list.filter((r) => r.u18), closed = list.filter((r) => r.status === "resolved").length;

  return (
    <>
      <LiveReports />
      <h2 className="demohead">Demo queue</h2>
      <Kpis>
        <Kpi label="Open" value={int(n("open", list))} note={`${int(list.filter((r) => r.status === "open" && r.priority === "high").length)} high priority`} />
        <Kpi label="In review" value={int(n("review", list))} note="Somebody is on it" />
        <Kpi label="Resolved" value={int(closed)} note={list.length ? `${pct(closed / list.length)} of ${plural(list.length, "report")}` : "No reports in this range"} />
        <Kpi label="Under 18, not resolved" value={int(kids.filter((r) => r.status !== "resolved").length)} note={`${plural(kids.length, "report")} in this range`} />
      </Kpis>
      <div className="bar-row">
        <Seg label="Queue" value={queue} onChange={(q) => { setQueue(q); setPicked(null); setPage(10); }} options={[{ id: "adult", name: "18+ reports", count: adults.filter((r) => r.status !== "resolved").length }, { id: "u18", name: "Under 18 reports", count: kids.filter((r) => r.status !== "resolved").length }]} />
        <Seg label="Status" value={status} onChange={(s) => { setStatus(s); setPicked(null); setPage(10); }} options={[{ id: "open", name: "Open", count: n("open") }, { id: "review", name: "In review", count: n("review") }, { id: "resolved", name: "Resolved", count: n("resolved") }, { id: "all", name: "All", count: mine.length }]} />
        <ExportButton def={def} />
      </div>
      {queue === "u18" && <Note icon="shield"><b>Under 18 cases are handled apart.</b> No name, handle, age, picture or message is shown, and nobody can be contacted from here. Anything that needs a person goes to the child-safety lead on site.</Note>}
      <div className="triage">
        <section className="panel flush" aria-label={queue === "u18" ? "Under 18 queue" : "Report queue"}>
          {shown.length ? <ul className="queue">{shown.slice(0, page).map((r) => (
            <li key={r.id}><button aria-pressed={sel?.id === r.id} onClick={() => setPicked(r.id)}>
              <span className="q-main"><b>{r.reason}</b><em>{r.surface}{r.u18 ? "" : ` · ${r.handle}`}</em></span>
              <span className="q-side">{r.priority === "high" && r.status !== "resolved" && <span className="tag critical"><Icon name="alert" />High</span>}<StatusTag s={r.status} /></span>
              <span className="q-meta"><code>{r.id}</code><span>{when(r)}</span></span>
            </button></li>
          ))}</ul> : <p className="empty">{status === "open" ? "Nothing open in this queue. Good work." : "No reports here."}</p>}
          {shown.length > page && <button className="more" onClick={() => setPage(page + 20)}>Show more ({int(shown.length - page)} left)</button>}
        </section>
        <section className="panel case" aria-label="Selected report" aria-live="polite">
          {sel ? <>
            <header><div><h2>{sel.reason}</h2><p><code>{sel.id}</code> · reported {when(sel)}</p></div><StatusTag s={sel.status} /></header>
            <dl className="facts">
              <div><dt>Where</dt><dd>{sel.surface}</dd></div>
              {sel.u18 ? <div><dt>Account</dt><dd>Under 18 pass, details hidden</dd></div> : <><div><dt>Account (made up)</dt><dd><code>{sel.handle}</code></dd></div><div><dt>Reported by</dt><dd>{plural(sel.times, "person", "people")}</dd></div></>}
              <div><dt>Priority</dt><dd>{sel.priority === "high" ? "High" : "Normal"}</dd></div>
              {sel.status !== "resolved" ? <div><dt>Waiting</dt><dd>{wait(sel)}</dd></div> : <div><dt>Outcome</dt><dd>{sel.outcome}</dd></div>}
              <div><dt>Handled by</dt><dd>{sel.owner ?? "Nobody yet"}</dd></div>
            </dl>
            {sel.status === "open" && <div className="acts"><button className="btn primary" onClick={() => set(sel, "review")}>Start review</button></div>}
            {sel.status !== "resolved" && <><h3>Resolve as</h3><div className="acts">{(sel.u18 ? OUTCOMES_U18 : OUTCOMES).map((o) => <button key={o} className="btn" onClick={() => set(sel, "resolved", o)}>{o}</button>)}</div></>}
            {sel.status !== "open" && <div className="acts"><button className="btn quiet" onClick={() => set(sel, "open")}>{sel.status === "resolved" ? "Reopen" : "Back to open"}</button></div>}
            <p className="fine">Demo: decisions are kept in this browser and in the audit log. No account is changed.</p>
          </> : <p className="empty">Choose a report to see it here.</p>}
        </section>
        <Panel title="Reasons" note={queue === "u18" ? "Under 18 queue, all statuses" : "18+ queue, all statuses"} table={reasonDef}>{reasons.length ? <Bars wrap label="reports" format={int} items={reasons} /> : <p className="empty">No reports in this range.</p>}</Panel>
      </div>
    </>
  );
}
