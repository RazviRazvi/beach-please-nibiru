import { D, L } from "../legacy";
import { act, media, set, useStore } from "../store";
import { Countdown, Icon, STAGE_COLOR, Ticker, Tri, Wordmark } from "../ui/kit";

export function Header({ title }: { title: React.ReactNode }) {
  const avatar = useStore((s) => (s.age === "minor" ? null : s.gender === "f" ? D.me.adult.avatars.f : D.me.adult.avatars.m));
  const unread = useStore((s) => s.chats.some((c) => c.unread));
  return (
    <div className="topbar">
      <h1 className="title">{title}</h1>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="iconbtn" aria-label="Chats" onClick={() => set({ tab: "social", page: null })}>
          <Icon name="chat" />
          {unread && <span className="dot" />}
        </button>
        <button onClick={() => set({ page: "me" })} aria-label="Me">
          {avatar ? (
            <img className="avatar avatar--btn" src={media(avatar)} alt="" />
          ) : (
            <span className="avatar avatar--btn" style={{ display: "grid", placeItems: "center", fontWeight: 800 }}>S</span>
          )}
        </button>
      </div>
    </div>
  );
}

function BattlePass() {
  const s = useStore((x) => x);
  const lv = L.levelOf(s.xp);
  const ready = L.readyTiers(s);
  return (
    <div className="card pass">
      <div className="pass__head">
        <div>
          <div className="kicker">Battle Pass</div>
          <div className="pass__level">
            Level <em>{lv.level}</em>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="wallet">
            <Icon name="wallet" size="sm" /> {s.balance} LEI
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6, fontWeight: 700 }}>
            {lv.next ? `${s.xp} / ${lv.next.xp} XP` : `${s.xp} XP · MAX`}
          </div>
        </div>
      </div>
      <div className="meter">
        <div className="meter__fill" style={{ width: `${lv.pct}%` }} />
      </div>
      <div style={{ fontSize: 13, color: "var(--text-2)", fontWeight: 600 }}>
        {ready.length ? `Level ${ready[0]} reward is ready. Tap Claim.` : lv.next ? `${lv.left} XP to ${L.rewardOf(lv.next, s).short}` : "All rewards claimed"}
      </div>
      <div className="rail">
        {D.pass.levels.map((x: { level: number; xp: number }) => {
          const st = L.tierState(x.level, s);
          const r = L.rewardOf(x, s);
          return (
            <div key={x.level} className={`tile tile--${st}`}>
              <span className="tile__lvl">L{x.level}</span>
              <Icon name={r.icon} size="lg" />
              <span>{r.short}</span>
              {st === "ready" ? (
                <button className="btn btn--primary" onClick={() => act.claim(x.level)}>Claim</button>
              ) : st === "claimed" ? (
                <span style={{ color: "var(--accent-text)", display: "flex", gap: 3, alignItems: "center" }}>
                  <Icon name="check" size="sm" /> Claimed
                </span>
              ) : (
                <span className="muted" style={{ display: "flex", gap: 3, alignItems: "center" }}>
                  {st === "locked" && <Icon name="lock" size="sm" />}
                  {x.xp} XP
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tasks() {
  const done = useStore((s) => s.tasksDone);
  const list = D.tasks.list as { id: string; title: string; xp: number; icon: string; instant?: boolean; cta?: string; go?: { pane?: string } }[];
  return (
    <div className="card card--flush">
      {list.map((t) => {
        const isDone = done.includes(t.id);
        return (
          <div key={t.id} className={`task ${isDone ? "task--done" : ""}`}>
            <span className="task__ic">
              <Icon name={isDone ? "check" : t.icon} />
            </span>
            <div className="row__main">
              <div className="row__title">{t.title}</div>
              <div className="xp">+{t.xp} XP</div>
            </div>
            {!isDone &&
              (t.instant ? (
                <button className="btn btn--ghost btn--xs" onClick={() => act.doTask(t.id)}>{t.cta}</button>
              ) : t.id === "story" ? (
                <button className="btn btn--outline btn--xs" onClick={() => act.tab("story")}>Open</button>
              ) : (
                <Icon name="chevron-right" />
              ))}
          </div>
        );
      })}
    </div>
  );
}

export function Today() {
  const fest = useStore((s) => s.fest);
  const going = useStore((s) => s.going);
  const minor = useStore((s) => s.age === "minor");
  const live = L.liveSets();
  const hl = L.headliner(D.today);
  const mine = L.goingOfDay(going, D.today);
  const day = D.days.find((d: { id: string }) => d.id === D.today);
  return (
    <div className="scroll">
      <div style={{ margin: "2px 0 -2px" }}>
        <Wordmark size={fest === "bp" ? 15 : 14} />
      </div>
      <Header title={fest === "bp" ? <>Tonight<em>.</em></> : <><em>Tonight</em> on the planet</>} />
      <div className={`hero ${fest === "bp" ? "thermal" : ""}`} style={{ minHeight: 360 }}>
        <img src={media(fest === "bp" ? "photo_bp_2" : "photo_nibiru_2")} alt="" />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: "auto" }}>
          {live.slice(0, 2).map((s: { id: string; artist: string; stageId: string }) => (
            <span key={s.id} className="tag">
              <span className="live-dot" /> Live · {s.artist}
            </span>
          ))}
        </div>
        <div className="hero__meta" style={{ marginTop: 10 }}>
          {fest === "bp" ? <>{day?.long} <i>▼</i> Headliner</> : <>{day?.long} · Headliner</>}
        </div>
        <div className="hero__word">{hl?.artist}</div>
        {hl && (
          <div style={{ margin: "2px 0 14px" }}>
            <Countdown to={hl.time} />
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>
            <span className="stage-dot" style={{ background: STAGE_COLOR[hl?.stageId] }} />
            {L.stageName(hl?.stageId, fest)} · {hl?.time}
          </span>
          {hl && (
            <button className="going" aria-pressed={going.includes(hl.id)} onClick={() => act.toggleGoing(hl.id)}>
              <Icon name={going.includes(hl.id) ? "check" : "plus"} size="sm" /> Going
            </button>
          )}
        </div>
      </div>

      <div style={{ margin: "22px 0 0" }}>
        <Ticker items={["Make your story", "AI cuts it to the beat", fest === "bp" ? "Beach, Please! template" : "NIBIRU template", "Post it tonight"]} />
      </div>
      <button className="card promo" style={{ marginTop: 22 }} onClick={() => act.tab("story")}>
        {fest === "bp" && <Tri />}
        <div style={{ display: "flex" }}>
          {["photo_set_2", "photo_crew_2", "photo_set_5"].map((k, i) => (
            <img key={k} src={media(k)} alt="" style={{ width: 52, height: 76, objectFit: "cover", borderRadius: 10, marginLeft: i ? -22 : 0, transform: `rotate(${(i - 1) * 8}deg)`, border: "2px solid var(--bg)" }} />
          ))}
        </div>
        <div style={{ flex: 1 }}>
          <div className="kicker">Story Studio · AI</div>
          <div style={{ fontWeight: 800, fontSize: 17, margin: "3px 0" }}>Your night, cut to the beat</div>
          <div className="muted" style={{ fontSize: 13 }}>Drop your photos and videos. We make the reel.</div>
        </div>
        <Icon name="chevron-right" />
      </button>

      <div className="section"><span>Your <em>plan</em></span> <small>{mine.length} sets today</small></div>
      <div className="card card--flush">
        {mine.length === 0 && <div className="row muted">Nothing saved today. Open the Lineup.</div>}
        {mine.map((s: { id: string; artist: string; time: string; stageId: string }) => (
          <button key={s.id} className="row row--mine" onClick={() => act.route(D.stages.find((x: { id: string }) => x.id === s.stageId)?.marker)}>
            <span className="row__time">{s.time}</span>
            <div className="row__main">
              <div className="row__title">{s.artist}</div>
              <div className="row__sub">
                <span className="stage-dot" style={{ background: STAGE_COLOR[s.stageId] }} /> {L.stageName(s.stageId, fest)}
                {L.isLive(s) && <span className="tag tag--accent">Live</span>}
              </div>
            </div>
            <Icon name="route" />
          </button>
        ))}
      </div>

      <div className="section"><span>Battle <em>Pass</em></span></div>
      <BattlePass />
      <div className="section">
        <span>Today's <em>tasks</em></span> <small>{useStore((s) => s.tasksDone.length)} of {D.tasks.list.length}</small>
      </div>
      <Tasks />
      {minor && <p className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 18 }}>Under 18 pass · no alcohol rewards, no strangers, safe mode on.</p>}
    </div>
  );
}
