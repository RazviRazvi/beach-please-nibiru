import { useState } from "react";
import { D, L } from "../legacy";
import { act, media, useStore } from "../store";
import { Icon, Sheet, STAGE_COLOR, Ticker, Tri } from "../ui/kit";
import { Header } from "./Today";

type Set = { id: string; day: string; stageId: string; artist: string; time: string; end: string; genre: string | null; headliner: boolean; from?: string | null };
const HEAD_PHOTO = ["photo_set_1", "photo_set_3", "photo_set_4", "photo_set_6", "photo_set_2"];

export function Lineup() {
  const fest = useStore((s) => s.fest);
  const going = useStore((s) => s.going);
  const [day, setDay] = useState<string>(D.today);
  const [stage, setStage] = useState("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [open, setOpen] = useState<Set | null>(null);
  const hl: Set | null = L.headliner(day);
  let sets: Set[] = L.filterSets({ day, stage, hour: "all" });
  if (mineOnly) sets = sets.filter((s) => going.includes(s.id));
  const dayIdx = D.days.findIndex((d: { id: string }) => d.id === day);
  const friends = (id: string) => L.friendsGoing(id, useStoreSnapshot()).map((m: { name: string }) => m.name);

  return (
    <div className="scroll">
      <Header title="Lineup" />
      <div className="chips">
        {D.days.map((d: { id: string; dow: string; num: string }) => (
          <button key={d.id} className="chip chip--day" aria-pressed={d.id === day} onClick={() => setDay(d.id)}>
            <small>{d.dow}</small>
            <b>{d.num}</b>
          </button>
        ))}
      </div>
      <div className="chips" style={{ marginTop: 10 }}>
        <button className="chip" aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)}>
          <Icon name="check" size="sm" /> My plan
        </button>
        <button className="chip" aria-pressed={stage === "all"} onClick={() => setStage("all")}>All stages</button>
        {D.stages.map((s: { id: string }) => (
          <button key={s.id} className="chip" aria-pressed={stage === s.id} onClick={() => setStage(s.id)}>
            <span className="stage-dot" style={{ background: STAGE_COLOR[s.id] }} /> {L.stageName(s.id, fest)}
          </button>
        ))}
      </div>

      {hl && !mineOnly && (
        <div className={`headliner ${going.includes(hl.id) ? "headliner--going" : ""}`} onClick={() => setOpen(hl)}>
          <img src={media(HEAD_PHOTO[dayIdx] || "photo_set_1")} alt="" />
          {fest === "bp" && <Tri />}
          <div className="kicker">{day === D.today ? "Tonight's headliner" : "Headliner"}</div>
          <div className="headliner__name">{hl.artist}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 14, display: "flex", gap: 6, alignItems: "center" }}>
              <span className="stage-dot" style={{ background: STAGE_COLOR[hl.stageId] }} /> {L.stageName(hl.stageId, fest)} · {hl.time}
            </span>
            <button
              className="going"
              aria-pressed={going.includes(hl.id)}
              onClick={(e) => {
                e.stopPropagation();
                act.toggleGoing(hl.id);
              }}
            >
              <Icon name={going.includes(hl.id) ? "check" : "plus"} size="sm" /> Going
            </button>
          </div>
        </div>
      )}

      {!mineOnly && (
        <div style={{ marginTop: 18 }}>
          <Ticker variant="marquee" items={L.filterSets({ day, stage: "all", hour: "all" }).filter((x: Set) => x.headliner || x.stageId === "main").slice(0, 6).map((x: Set) => x.artist)} />
        </div>
      )}

      <div className="card card--flush" style={{ marginTop: 14 }}>
        {sets.length === 0 && <div className="row muted">No sets match.</div>}
        {sets.map((s) => {
          const mine = going.includes(s.id);
          const live = L.isLive(s);
          return (
            <div key={s.id} className={`row ${mine ? "row--mine" : ""}`} onClick={() => setOpen(s)} style={{ cursor: "pointer" }}>
              <span className="row__time">{live ? <span className="live-dot" style={{ display: "inline-block" }} /> : s.time}</span>
              <div className="row__main">
                <div className="row__title">{s.artist}</div>
                <div className="row__sub">
                  <span className="stage-dot" style={{ background: STAGE_COLOR[s.stageId] }} /> {L.stageName(s.stageId, fest)}
                  {live && <span style={{ color: "var(--accent-text)", fontWeight: 800 }}>· LIVE</span>}
                  {s.from && <span>· {s.from}</span>}
                </div>
              </div>
              <button
                className="going"
                aria-pressed={mine}
                onClick={(e) => {
                  e.stopPropagation();
                  act.toggleGoing(s.id);
                }}
              >
                <Icon name={mine ? "check" : "plus"} size="sm" /> Going
              </button>
            </div>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>{D.festivals[fest].lineupNote}</p>

      {open && (
        <Sheet onClose={() => setOpen(null)}>
          <div className="kicker">
            {D.days.find((d: { id: string }) => d.id === open.day)?.long} · {open.time}–{open.end}
          </div>
          <div className="sheet__title">{open.artist}</div>
          <div className="row__sub" style={{ fontSize: 15 }}>
            <span className="stage-dot" style={{ background: STAGE_COLOR[open.stageId] }} /> {L.stageName(open.stageId, fest)}
            {open.genre && <> · {open.genre}</>}
          </div>
          {friends(open.id).length > 0 && (
            <p style={{ color: "var(--text-2)" }}>
              <Icon name="users" size="sm" /> {friends(open.id).join(", ")} from your crew {friends(open.id).length > 1 ? "are" : "is"} going
            </p>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button className="btn btn--primary" style={{ flex: 1 }} onClick={() => act.toggleGoing(open.id)}>
              <Icon name={going.includes(open.id) ? "check" : "plus"} /> {going.includes(open.id) ? "Going" : "I'm going"}
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => {
                const m = D.stages.find((x: { id: string }) => x.id === open.stageId)?.marker;
                setOpen(null);
                act.route(m);
              }}
            >
              <Icon name="route" /> Show the way
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

import { getState } from "../store";
function useStoreSnapshot() {
  return getState();
}
