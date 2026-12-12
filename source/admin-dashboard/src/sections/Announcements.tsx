import { useState } from "react";
import { hhmm } from "../sim/time.ts";
import { useApp, type Draft } from "../store.ts";
import { int } from "../ui/format.ts";
import { Icon } from "../ui/icons.tsx";
import { Seg, TablePanel, type TableDef } from "../ui/kit.tsx";

const TITLE = 48, BODY = 160, PUSH_ON = 0.78, MINORS = 0.14;
const STARTERS = [
  { name: "Set moved", title: "{set} starts later", body: "New start time: 00:15, same stage. Your plan in the app is already updated." },
  { name: "Doors", title: "Use the other entrance", body: "The main entrance is busy right now. The second one has a short line." },
  { name: "Weather", title: "Rain in the next hour", body: "Stages stay open for now. Keep your phone dry and check the app for changes." },
  { name: "Water", title: "Time for water", body: "Refill points are free all night. Take a friend with you." },
];
export function Announcements() {
  const { id, m, clock, saved, update, log, toast } = useApp();
  const [to, setTo] = useState<"festival" | "stage" | "set">("festival");
  const [stage, setStage] = useState(m.f.stages[0].id);
  const coming = m.f.sets.filter((s) => m.dateOf(s) > clock.date || (m.dateOf(s) === clock.date && s.to > clock.min)).sort((a, b) => m.dateOf(a).localeCompare(m.dateOf(b)) || a.from - b.from);
  const [setId, setSetId] = useState("");
  const [minors, setMinors] = useState(true);
  const [title, setTitle] = useState(""), [body, setBody] = useState("");
  const set = coming.find((s) => s.id === setId) ?? coming.find((s) => s.headliner) ?? coming[0];
  const day = m.f.days.find((d) => d.date === clock.date);
  const stagePeople = Math.max(0, ...m.setsOn(clock.date).filter((s) => s.stage === stage && s.to > clock.min).map((s) => m.going(s, clock)));
  const people = to === "festival" ? m.users(clock.date) : to === "stage" ? stagePeople : set ? m.going(set, clock) : 0;
  const reach = Math.round(people * PUSH_ON * (minors ? 1 : 1 - MINORS));
  const audience = `${to === "festival" ? `Everyone at ${m.f.name}` : to === "stage" ? `Saved a set still to come at the ${m.stage(stage)} tonight` : set ? `Going to ${set.artist}` : "Nobody"}${minors ? "" : ", 18+ only"}`;
  const ready = title.trim().length > 0 && body.trim().length > 0 && reach > 0;
  const drafts = saved.drafts.filter((d) => d.festival === id);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const d: Draft = { id: `d${Date.now()}`, festival: id, title: title.trim(), body: body.trim(), audience, reach, at: new Date().toISOString() };
    update((s) => ({ ...s, drafts: [d, ...s.drafts].slice(0, 100) }));
    log("Saved an announcement (not sent)", `“${d.title}” for ${audience}`);
    toast("Saved to the list. Not sent: this is a demo.");
    setTitle(""); setBody("");
  };
  const def: TableDef<Draft> = { name: "Announcements", rows: drafts, id: (d) => d.id, cols: [
    { key: "m", head: "Message", value: (d) => `${d.title}: ${d.body}`, cell: (d) => <><b>{d.title}</b><small>{d.body}</small></> }, { key: "a", head: "Audience", value: (d) => d.audience }, { key: "r", head: "Would reach", num: true, value: (d) => d.reach },
    { key: "t", head: "Written", value: (d) => d.at.slice(0, 16).replace("T", " "), cell: (d) => new Date(d.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) },
    { key: "s", head: "State", value: () => "Not sent, demo", cell: () => <span className="tag none"><Icon name="lock" />Not sent, demo</span> }] };

  return (
    <>
      <div className="compose">
        <form className="panel" onSubmit={add}>
          <header><div><h2>Write a push message</h2><p>Start from an example, or write your own.</p></div><div className="panel-act">{STARTERS.map((s) => <button type="button" key={s.name} className="btn sm" onClick={() => { setTitle(s.title.replace("{set}", set?.artist ?? "The next set")); setBody(s.body); if (s.name === "Set moved") setTo("set"); }}>{s.name}</button>)}</div></header>
          <fieldset><legend>Who gets it</legend>
            <Seg label="Audience" value={to} onChange={setTo} options={[{ id: "festival", name: "Whole festival" }, { id: "stage", name: "A stage tonight" }, { id: "set", name: "Going to a set" }]} />
            {to === "stage" && <label className="line">Stage<select value={stage} onChange={(e) => setStage(e.target.value)}>{m.f.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
            {to === "set" && <label className="line">Set{coming.length ? <select value={set?.id} onChange={(e) => setSetId(e.target.value)}>{m.f.days.filter((d) => coming.some((s) => s.day === d.id)).map((d) => <optgroup key={d.id} label={d.long}>{coming.filter((s) => s.day === d.id).map((s) => <option key={s.id} value={s.id}>{s.time} {s.artist}, {m.stage(s.stage)}</option>)}</optgroup>)}</select> : <span>No sets left at this time.</span>}</label>}
            <label className="check"><input type="checkbox" checked={minors} onChange={(e) => setMinors(e.target.checked)} />Include Under 18 wristbands</label>
          </fieldset>
          <label className="stacked">Title<span className="left">{TITLE - title.length} left</span><input value={title} maxLength={TITLE} onChange={(e) => setTitle(e.target.value)} placeholder="What happened, in a few words" /></label>
          <label className="stacked">Message<span className="left">{BODY - body.length} left</span><textarea rows={3} value={body} maxLength={BODY} onChange={(e) => setBody(e.target.value)} placeholder="What people should do now" /></label>
          <div className="send"><div><b>{int(reach)} phones</b><span>would get this: {Math.round(PUSH_ON * 100)}% of {int(people)} people have notifications on (simulated)</span></div><button className="btn primary" disabled={!ready}>Save without sending</button></div>
        </form>
        <section className="panel preview" aria-label="Preview">
          <header><div><h2>Preview</h2><p>On a locked phone</p></div><span className="tag none"><Icon name="lock" />Not sent, demo</span></header>
          <div className="phone">
            <div className="phone-time">{hhmm(clock.min)}</div>
            <div className="phone-date">{day?.long ?? ""}</div>
            <div className="push"><img className="push-icon" src={`/brand/${id}-app-icon.png`} alt="" /><div><div className="push-top"><b>{m.f.name}</b><span>now</span></div><strong>{title || "Your title"}</strong><p>{body || "Your message shows here as you type."}</p></div></div>
          </div>
          <p className="fine">To: {audience}. Sending is not built: no phone gets anything from this page.</p>
        </section>
      </div>
      <TablePanel title="Saved messages" def={def} empty="Nothing written yet. Messages you save show up here." page={8} />
    </>
  );
}
