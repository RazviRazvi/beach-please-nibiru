import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { app } from "./data/app.ts";
import { LIVE_KINDS, isDone, type LiveReport } from "./data/live.ts";
import type { FestivalId, UgcData } from "./data/types.ts";
import { AppContext, ROLES, SECTIONS, can, defaultClock, fresh, getModel, load, resolveRange, save, validClock, type Ctx, type Role, type Saved, type SectionId } from "./store.ts";
import { reports } from "./sim/reports.ts";
import { FilterBar } from "./ui/FilterBar.tsx";
import { Icon } from "./ui/icons.tsx";
import { TipLayer, showTip } from "./ui/tip.tsx";
import nibiruLogo from "./ui/nibiru-logo.svg?raw";
import { Overview } from "./sections/Overview.tsx";
import { Lineup } from "./sections/Lineup.tsx";
import { Tickets } from "./sections/Tickets.tsx";
import { Community } from "./sections/Community.tsx";
import { Activities } from "./sections/Activities.tsx";
import { Artists } from "./sections/Artists.tsx";
import { Vision } from "./sections/Vision.tsx";
import { ago } from "./sections/LiveReports.tsx";
import { Safety } from "./sections/Safety.tsx";
import { Announcements } from "./sections/Announcements.tsx";
import { Admin } from "./sections/Admin.tsx";

const VIEW: Record<SectionId, () => React.ReactNode> = { overview: Overview, lineup: Lineup, tickets: Tickets, community: Community, activities: Activities, artists: Artists, vision: Vision, safety: Safety, announcements: Announcements, admin: Admin };

function readHash(): { id: FestivalId; section: SectionId } {
  const [, f, s] = location.hash.split("/");
  return { id: f === "nb" ? "nb" : "bp", section: SECTIONS.find((x) => x.id === s)?.id ?? "vision" };
}

export function App() {
  const [{ id, section }, setRoute] = useState(readHash);
  const [saved, setSaved] = useState<Saved>(load);
  const [ugc, setUgc] = useState<UgcData | null>(null);
  const [ugcChecked, setChecked] = useState<string | null>(null);
  const [toastText, setToast] = useState<{ text: string; n: number } | null>(null);
  const [live, setLive] = useState<LiveReport[]>([]);
  const [liveNow, setNow] = useState(Date.now);
  const [liveUp, setUp] = useState(true);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const f = () => { setRoute(readHash()); showTip(null); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.festival = id;
    el.dataset.theme = saved.theme;
    document.title = `${live.some((r) => r.status === "open") ? "(!) " : ""}${SECTIONS.find((s) => s.id === section)!.name} · ${app.festivals[id].name} admin`;
  }, [id, section, saved.theme, live]);

  // safety reports from the app: every 2 seconds
  const askLive = useCallback(async () => {
    try {
      const r = await fetch("/live/reports", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setLive((await r.json()) as LiveReport[]); setUp(true);
    } catch { setUp(false); }
    setNow(Date.now());
  }, []);
  useEffect(() => { void askLive(); const t = setInterval(askLive, 2000); return () => clearInterval(t); }, [askLive]);

  // fan clips: ask the banda-app server now, then every 20 seconds
  useEffect(() => {
    let on = true;
    const ask = async () => {
      let d: UgcData;
      try { d = (await (await fetch("/live/ugc")).json()) as UgcData; } catch { d = { live: false, clips: [], posts: [], challenges: [], tracks: [] }; }
      if (!on) return;
      setUgc(d);
      setChecked(new Date().toLocaleTimeString("en-GB"));
    };
    void ask();
    const t = setInterval(ask, 20_000);
    return () => { on = false; clearInterval(t); };
  }, []);
  useEffect(() => {
    if (!toastText) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toastText]);

  const update = useCallback((fn: (s: Saved) => Saved) => setSaved((s) => { const n = fn(s); save(n); return n; }), []);
  const toast = useCallback((text: string) => setToast({ text, n: Date.now() }), []);
  const go = useCallback((s: SectionId) => { location.hash = `/${id}/${s}`; scrollTo(0, 0); }, [id]);
  const log = useCallback((action: string, detail: string) => update((s) => ({
    ...s, audit: [{ id: `a${Date.now()}${s.audit.length}`, at: new Date().toISOString(), who: "you", role: s.role, action, detail, festival: id, demo: false }, ...s.audit].slice(0, 300),
  })), [id, update]);

  const answer = useCallback<Ctx["answer"]>(async (r, change, what) => {
    try {
      const x = await fetch(`/live/reports/${r.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });
      if (!x.ok) throw new Error(String(x.status));
      log(what, `Live report ${r.code}: ${LIVE_KINDS[r.kind].toLowerCase()}, ${r.place}`); toast(`${what} · ${r.code}`);
    } catch { toast(`${r.code} was not updated. Try again.`); }
    await askLive();
  }, [askLive, log, toast]);

  const m = getModel(id);
  const saveClock = saved.clock[id];
  const clock = useMemo(() => (validClock(saveClock, id) ? saveClock : defaultClock(id)), [saveClock, id]);
  const range = useMemo(() => resolveRange(saved.range[id], id, clock), [saved.range, id, clock]);
  const ctx: Ctx = { id, m, clock, range, section, saved, ugc, ugcChecked, live, liveNow, liveUp, answer, go, update, log, toast };

  const allowed = can(saved.role, section);
  const View = VIEW[section];
  const open = useMemo(() => reports(m, { from: m.f.days[0].date, to: clock.date }, clock, saved.triage).filter((r) => r.status === "open").length, [m, clock, saved.triage]) + live.filter((r) => r.festival === id && !isDone(r)).length;
  const waiting = live.filter((r) => r.status === "open").sort((a, b) => (a.kind === "guardian" ? 0 : 1) - (b.kind === "guardian" ? 0 : 1) || a.at - b.at), first = waiting[0];
  const switchTo = (f: FestivalId) => { location.hash = `/${f}/${section}`; };
  const setRole = (role: Role) => {
    update((s) => ({ ...s, role }));
    log("Switched role", `${ROLES[saved.role].name} to ${ROLES[role].name}`);
  };
  const title = SECTIONS.find((s) => s.id === section)!.name;

  return (
    <AppContext.Provider value={ctx}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <aside className="side">
        <div className="brand" aria-label={`${app.festivals[id].name} admin`}>
          {id === "bp" ? <img src="/brand/bp-logo.webp" alt="Beach, Please!" /> : <span className="nb-logo" role="img" aria-label="NIBIRU" dangerouslySetInnerHTML={{ __html: nibiruLogo }} />}
        </div>
        <div className="fest" role="group" aria-label="Festival">
          {(["bp", "nb"] as const).map((f) => <button key={f} aria-pressed={id === f} onClick={() => switchTo(f)}>{app.festivals[f].name}</button>)}
        </div>
        <nav aria-label="Sections">
          {SECTIONS.map((s) => {
            const yes = can(saved.role, s.id);
            return (
              <a key={s.id} href={`#/${id}/${s.id}`} title={"short" in s ? s.short : s.name} aria-current={section === s.id ? "page" : undefined} className={yes ? "" : "locked"} aria-label={yes ? undefined : `${s.name}, locked for ${ROLES[saved.role].name}`} onClick={() => scrollTo(0, 0)}>
                <Icon name={s.id} /><span>{"short" in s ? s.short : s.name}</span>
                {!yes ? <Icon name="lock" /> : s.id === "safety" && open > 0 ? <b className="count" aria-label={`${open} open reports`}>{open}</b> : s.id === "vision" ? <b className="nav-badge">AI</b> : null}
              </a>
            );
          })}
        </nav>
        <div className="side-foot">
          <label htmlFor="role">Viewing as</label>
          <select id="role" value={saved.role} onChange={(e) => setRole(e.target.value as Role)}>
            {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.name}</option>)}
          </select>
          <p>{app.festivals[id].name} admin. Made for HACKSTAGE.</p>
        </div>
      </aside>

      <div className="page">
        <header className="top">
          <h1>{title}</h1>
          <span className="demo-tag" title="Every count, sale and person on this dashboard is simulated. Line-up, prices and activity names come from the app."><Icon name="info" />Demo data</span>
          <button className="btn icon-only" onClick={() => update((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))} aria-label={saved.theme === "dark" ? "Use the light theme" : "Use the dark theme"}><Icon name={saved.theme === "dark" ? "sun" : "moon"} /></button>
        </header>
        <div role="alert">{first && can(saved.role, "safety") && <a className="livealert" href={`#/${first.festival}/safety`} onClick={() => scrollTo(0, 0)}><Icon name="alert" /><span><b>{LIVE_KINDS[first.kind]}</b> · {first.place} · {app.festivals[first.festival].name}</span><em>{ago(first.at, liveNow)}{waiting.length > 1 ? ` · ${waiting.length - 1} more waiting` : ""}</em><strong>Open</strong></a>}</div>
        <main id="main" ref={main} tabIndex={-1} key={`${id}-${section}`}>
          {allowed
            ? <>{section !== "admin" && section !== "vision" && <FilterBar />}<View /></>
            : <div className="locked-view"><Icon name="lock" /><h2>{title} is closed to the {ROLES[saved.role].name} role</h2><p>This role opens {ROLES[saved.role].sections.map((s) => SECTIONS.find((x) => x.id === s)!.name).join(", ")}.</p><div><button className="btn primary" onClick={() => go("overview")}>Go to Overview</button><button className="btn" onClick={() => setRole("admin")}>View as Admin</button></div></div>}
        </main>
        <footer className="foot">
          <p>Demo data: every count, sale, report and handle here is simulated from a fixed seed, except “Reports from the app” in Safety. The line-up, stages, prices and activity names are read from the app sketch ({app.festivals[id].source}).</p>
          <button className="btn quiet sm" onClick={() => { if (confirm("Reset the dashboard in this browser? Reports from the app, report decisions, drafts, the audit log and your settings go back to the start.")) { const s = fresh(); save(s); setSaved(s); void fetch("/live/reports/clear", { method: "POST" }).then(askLive); toast("Dashboard reset"); } }}>Reset demo</button>
        </footer>
      </div>
      <TipLayer />
      <div className="toast" role="status" aria-live="polite">{toastText && <span key={toastText.n}>{toastText.text}</span>}</div>
    </AppContext.Provider>
  );
}
