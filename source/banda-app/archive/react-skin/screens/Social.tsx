import { useEffect, useRef, useState } from "react";
import { D, L } from "../legacy";
import { act, getState, media, set, toast, useStore, type Chat } from "../store";
import { BackBar, Icon, Sheet } from "../ui/kit";
import { Header } from "./Today";

type Person = { id: string; name: string; age: number; photo: string; bio: string; hobbies: string[]; going: string[]; likesYou: boolean; hello: string; replies: string[] };
type Crew = { id: string; name: string; home: string; photo: string; tagline: string; members: { id: string; name: string; photo: string; prompt: string }[]; hello: { from: string; text: string }[] };

/* What the AI wingman says about a person: the shared sets first, then the shared interests. */
function wingLine(p: Person) {
  const s = getState();
  const sets = L.sharedInOrder(p, s.going).map((x: { artist: string }) => x.artist);
  const hob = p.hobbies.filter((h) => s.hobbies.includes(h)).map(L.hobbyLabel);
  const bits = [];
  if (sets.length) bits.push(`you're both at ${sets.slice(0, 2).join(" and ")}`);
  if (hob.length) bits.push(`you both love ${hob.slice(0, 2).join(" and ").toLowerCase()}`);
  return bits.length ? `${bits.join(", ")}.` : "new taste, new stories. Ask what they're seeing first.";
}

function Deck() {
  const show = useStore((s) => s.show);
  const seen = useStore((s) => s.seen);
  const going = useStore((s) => s.going);
  const people: Person[] = L.peopleFor({ show, going }, seen);
  const [match, setMatch] = useState<Person | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, y: 0, dx: 0, dy: 0, t: 0, active: false, id: -1 });

  const commit = (dir: 1 | -1) => {
    const p = people[0];
    if (!p) return;
    const el = top.current;
    const finish = () => {
      set({ seen: [...getState().seen, p.id] });
      if (dir > 0) {
        set({ liked: [...getState().liked, p.id] });
        if (p.likesYou && getState().liked.filter((id) => D.people.find((x: Person) => x.id === id)?.likesYou).length <= 2) {
          act.ensureChat({ id: `chat_${p.id}`, kind: "person", withId: p.id, unread: true, time: "now", messages: [{ type: "system", text: D.chats.personSystem }] });
          setMatch(p);
        } else toast(D.discover.likedToast);
      }
    };
    if (el && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transition = "transform 0.24s cubic-bezier(.2,.8,.2,1), opacity 0.24s";
      el.style.transform = `translate(${dir * 460}px, ${drag.current.dy * 0.2}px) rotate(${dir * 22}deg)`;
      el.style.opacity = "0";
      setTimeout(finish, 220);
    } else finish();
  };

  const stamp = (dx: number) => {
    const el = top.current;
    if (!el) return;
    const like = el.querySelector<HTMLElement>(".stamp--like");
    const pass = el.querySelector<HTMLElement>(".stamp--pass");
    if (like) like.style.opacity = String(Math.max(0, Math.min(1, dx / 72)));
    if (pass) pass.style.opacity = String(Math.max(0, Math.min(1, -dx / 72)));
  };

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), active: false, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId || !top.current) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(d.dx) < 6 || Math.abs(d.dy) > Math.abs(d.dx)) return;
      d.active = true;
      top.current.setPointerCapture(e.pointerId);
      top.current.style.transition = "none";
    }
    top.current.style.transform = `translate(${d.dx}px, ${d.dy * 0.18}px) rotate(${d.dx / 22}deg)`;
    stamp(d.dx);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.active || !top.current) return;
    const v = Math.abs(d.dx) / Math.max(1, performance.now() - d.t);
    if (Math.abs(d.dx) > 72 || (v > 0.45 && Math.abs(d.dx) > 24)) commit(d.dx > 0 ? 1 : -1);
    else {
      top.current.style.transition = "transform 0.26s cubic-bezier(.34,1.56,.64,1)";
      top.current.style.transform = "";
      stamp(0);
    }
  };

  useEffect(() => {
    if (top.current) {
      top.current.style.transition = "none";
      top.current.style.transform = "";
      top.current.style.opacity = "1";
      stamp(0);
    }
  }, [people[0]?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!people.length)
    return (
      <div className="card" style={{ textAlign: "center", marginTop: 20, padding: 30 }}>
        <div className="sheet__title">That's everyone</div>
        <p className="muted">New people appear as they save sets.</p>
        <button className="btn btn--ghost" onClick={() => set({ seen: [], liked: [] })}>
          <Icon name="reset" /> Start over
        </button>
      </div>
    );

  return (
    <>
      <div className="deck">
        {people.slice(0, 2).reverse().map((p, i, arr) => {
          const isTop = i === arr.length - 1;
          const shared = L.sharedInOrder(p, going).slice(0, 3);
          return (
            <div
              key={p.id}
              ref={isTop ? top : undefined}
              className="pcard"
              style={isTop ? undefined : { transform: "scale(0.95) translateY(12px)", filter: "brightness(0.7)" }}
              onPointerDown={isTop ? onDown : undefined}
              onPointerMove={isTop ? onMove : undefined}
              onPointerUp={isTop ? onUp : undefined}
              onPointerCancel={isTop ? onUp : undefined}
            >
              <img src={media(p.photo)} alt="" draggable={false} />
              <span className="stamp stamp--like">LIKE</span>
              <span className="stamp stamp--pass">PASS</span>
              <div className="pcard__body">
                <div className="pcard__chips">
                  {shared.map((s: { id: string; artist: string }) => (
                    <span key={s.id} className="tag tag--accent">
                      <Icon name="music" size="sm" /> {s.artist}
                    </span>
                  ))}
                </div>
                <div className="pcard__name">
                  {p.name} <span>{p.age}</span>
                </div>
                <div style={{ color: "var(--text-2)", fontSize: 14, marginTop: 4 }}>{p.bio}</div>
                <div className="pcard__ai">
                  <Icon name="spark" size="sm" />
                  <span>
                    <b>Why you'd click:</b> {wingLine(p)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="deckbtns">
        <button className="roundbtn" aria-label="Pass" onClick={() => commit(-1)}>
          <Icon name="x" />
        </button>
        <button className="roundbtn roundbtn--like" aria-label="Like" onClick={() => commit(1)}>
          <Icon name="flame" />
        </button>
      </div>
      {match && (
        <div className="match">
          <div className="match__title">It's<br />mutual</div>
          <div className="match__pics">
            <img src={media(getState().gender === "f" ? D.me.adult.avatars.f : D.me.adult.avatars.m)} alt="" />
            <img src={media(match.photo)} alt="" />
          </div>
          <p style={{ fontSize: 16, maxWidth: 300, color: "var(--text-2)" }}>
            {match.name} liked you too. {wingLine(match).replace(/^./, (c) => c.toUpperCase())}
          </p>
          <button
            className="btn btn--primary btn--block"
            style={{ maxWidth: 300 }}
            onClick={() => {
              act.openChat(`chat_${match.id}`);
              setMatch(null);
            }}
          >
            <Icon name="chat" /> Say hi
          </button>
          <button className="btn" style={{ color: "var(--text-2)" }} onClick={() => setMatch(null)}>
            Keep looking
          </button>
        </div>
      )}
    </>
  );
}

function Crews() {
  const s = useStore((x) => x);
  const [open, setOpen] = useState<Crew | null>(null);
  const ranked: { crew: Crew; match: { pct: number; reasons: { icon: string; text: string }[] } }[] = L.rankCrews(s);
  const matchCrew = (c: Crew) => {
    const ok = L.crewAccepts(s, c);
    set({ crewSent: [...s.crewSent, c.id] });
    if (ok) {
      set({ crewMatched: [...getState().crewMatched, c.id] });
      act.ensureChat({
        id: `chat_${c.id}`,
        kind: "crew",
        withId: c.id,
        unread: true,
        time: "now",
        messages: [{ type: "system", text: `You matched with ${c.name}` }, ...c.hello.map((h) => ({ type: "in" as const, from: h.from, text: h.text }))],
      });
      toast(`It's a match · group chat with ${c.name}`);
    } else toast("Request sent. Most crews answer within the hour.");
    setOpen(null);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
      {ranked.map(({ crew, match }) => (
        <button key={crew.id} className="card card--flush crew" style={{ textAlign: "left" }} onClick={() => setOpen(crew)}>
          <img className="crew__img" src={media(crew.photo)} alt="" />
          <div style={{ padding: 14, display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 17 }}>{crew.name}</div>
              <div className="muted" style={{ fontSize: 13, margin: "3px 0 8px" }}>
                {crew.members.length} friends · {crew.home}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-2)", display: "flex", gap: 6 }}>
                <Icon name={match.reasons[0].icon} size="sm" /> {match.reasons[0].text}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="crew__pct">{match.pct}%</div>
              <div className="faces" style={{ justifyContent: "flex-end", marginTop: 6 }}>
                {crew.members.slice(0, 4).map((m) => (
                  <img key={m.id} src={media(m.photo)} alt="" />
                ))}
              </div>
            </div>
          </div>
          {s.crewMatched.includes(crew.id) && <span className="tag tag--accent" style={{ position: "absolute", top: 12, left: 12 }}>Matched</span>}
        </button>
      ))}
      {open && (
        <Sheet onClose={() => setOpen(null)}>
          <div className="kicker">Crew Match · {L.crewMatch(s, open).pct}%</div>
          <div className="sheet__title">{open.name}</div>
          <p className="muted" style={{ marginTop: 0 }}>{open.tagline}</p>
          <div className="card" style={{ margin: "10px 0" }}>
            <div className="kicker" style={{ marginBottom: 8 }}>
              <Icon name="spark" size="sm" /> Why you match
            </div>
            {L.crewMatch(s, open).reasons.map((r: { icon: string; text: string }) => (
              <div key={r.text} style={{ display: "flex", gap: 8, padding: "5px 0", fontSize: 14 }}>
                <Icon name={r.icon} size="sm" /> {r.text}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "6px 0 14px" }}>
            {open.members.map((m) => (
              <div key={m.id} style={{ flex: "none", width: 110, textAlign: "center" }}>
                <img src={media(m.photo)} alt="" style={{ width: 84, height: 84, borderRadius: "50%", objectFit: "cover", margin: "0 auto" }} />
                <div style={{ fontWeight: 800, marginTop: 6 }}>{m.name}</div>
                <div className="muted" style={{ fontSize: 12 }}>{m.prompt}</div>
              </div>
            ))}
          </div>
          {s.crewMatched.includes(open.id) ? (
            <button className="btn btn--primary btn--block" onClick={() => (setOpen(null), act.openChat(`chat_${open.id}`))}>
              <Icon name="chat" /> Open group chat
            </button>
          ) : s.crewSent.includes(open.id) ? (
            <button className="btn btn--ghost btn--block" disabled>Request sent</button>
          ) : (
            <button className="btn btn--primary btn--block" onClick={() => matchCrew(open)}>
              <Icon name="users" /> Match with this crew
            </button>
          )}
        </Sheet>
      )}
    </div>
  );
}

function chatTitle(c: Chat) {
  if (c.kind === "mine") return L.myCrew(getState()).name;
  const crew = c.withId ? L.crewById(c.withId) : null;
  if (crew) return crew.name;
  const p = c.withId ? L.personById(c.withId) : null;
  return p ? p.name : "Chat";
}
function chatPhoto(c: Chat) {
  const crew = c.withId ? L.crewById(c.withId) : null;
  if (crew) return media(crew.photo);
  const p = c.withId ? L.personById(c.withId) : null;
  if (p) return media(p.photo);
  return media("photo_crew_5");
}

function Chats() {
  const chats = useStore((s) => s.chats);
  return (
    <div className="card card--flush" style={{ marginTop: 14 }}>
      {chats.map((c) => {
        const last = [...c.messages].reverse().find((m) => m.type !== "system");
        const text = !last ? "Say hi" : last.type === "meetup" ? `Meeting point: ${last.place}` : last.type === "out" ? `You: ${last.text}` : "text" in last ? last.text : "";
        return (
          <button key={c.id} className="row" onClick={() => act.openChat(c.id)}>
            <img className="avatar" style={{ width: 52, height: 52 }} src={chatPhoto(c)} alt="" />
            <div className="row__main">
              <div className="row__title">{chatTitle(c)}</div>
              <div className="row__sub" style={{ color: c.unread ? "var(--text)" : undefined, fontWeight: c.unread ? 700 : 500 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{text}</span>
              </div>
            </div>
            <div style={{ textAlign: "right", fontSize: 12 }} className="muted">
              {c.time}
              {c.unread && <div className="live-dot" style={{ marginLeft: "auto", marginTop: 6 }} />}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function MinorFriends() {
  const fest = useStore((s) => s.fest);
  return (
    <div className="card" style={{ marginTop: 14, textAlign: "center", padding: 24 }}>
      <Icon name="shield" size="lg" />
      <div className="sheet__title" style={{ marginTop: 10 }}>Add friends face to face</div>
      <p className="muted">On an Under 18 wristband you add people by scanning their code, in person. No swiping, no strangers, no adults.</p>
      <div className="qr" style={{ background: "#fff", color: "#000", fontFamily: "var(--font-display)", fontSize: 26, placeItems: "center" }}>
        {fest.toUpperCase()}-FR-7Q2K
      </div>
      <button className="btn btn--primary btn--block" onClick={() => toast("Camera opens · point it at your friend's code")}>
        <Icon name="scan" /> Scan a friend's code
      </button>
    </div>
  );
}

export function Social() {
  const minor = useStore((s) => s.age === "minor");
  const [pane, setPane] = useState<"people" | "crews" | "chats">(minor ? "chats" : "people");
  const unread = useStore((s) => s.chats.filter((c) => c.unread).length);
  return (
    <div className="scroll">
      <Header title="Your people" />
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={pane === "people"} onClick={() => setPane("people")}>{minor ? "Friends" : "People"}</button>
        {!minor && <button role="tab" aria-selected={pane === "crews"} onClick={() => setPane("crews")}>Crews</button>}
        <button role="tab" aria-selected={pane === "chats"} onClick={() => setPane("chats")}>
          Chats{unread ? ` · ${unread}` : ""}
        </button>
      </div>
      {pane === "people" && (minor ? <MinorFriends /> : <Deck />)}
      {pane === "crews" && <Crews />}
      {pane === "chats" && <Chats />}
      {pane !== "chats" && !minor && (
        <p className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 16 }}>
          <Icon name="verified" size="sm" /> Everyone here is on a verified 18+ wristband.
        </p>
      )}
    </div>
  );
}

export function ChatThread({ id }: { id: string }) {
  const chat = useStore((s) => s.chats.find((c) => c.id === id));
  const s = getState();
  const end = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat?.messages.length]);
  if (!chat) return null;
  const person = chat.kind === "person" && chat.withId ? (L.personById(chat.withId) as Person) : null;
  const crew = chat.withId ? (L.crewById(chat.withId) as (Crew & { replies: { from: string; text: string }[] }) | null) : null;
  const hasMeet = chat.messages.some((m) => m.type === "meetup");
  const hasOut = chat.messages.some((m) => m.type === "out");
  const meet = L.meetupFor(chat, s);
  const hello = L.helloFor(chat, s);
  const nameOf = (from: string) => crew?.members.find((m) => m.id === from)?.name ?? L.myCrew(s).members.find((m: { id: string }) => m.id === from)?.name ?? from;

  const reply = (n: number) => {
    setTimeout(() => {
      if (person) act.send(id, { type: "in", from: person.id, text: person.replies[n % person.replies.length] });
      else if (crew?.replies) {
        const r = crew.replies[n % crew.replies.length];
        act.send(id, { type: "in", from: r.from, text: r.text });
      } else act.send(id, { type: "in", from: "teo", text: D.chats.replies[n % D.chats.replies.length] });
    }, 1300);
  };
  const sendText = (t: string) => {
    if (!t.trim()) return;
    act.send(id, { type: "out", text: t.trim() });
    setText("");
    reply(chat.messages.filter((m) => m.type === "out").length);
  };

  return (
    <div className="fullpage">
      <BackBar
        title={chatTitle(chat)}
        onBack={() => set({ openChat: null })}
        right={<img className="avatar" src={chatPhoto(chat)} alt="" />}
      />
      <div className="thread">
        {chat.messages.map((m, i) =>
          m.type === "system" ? (
            <div key={i} className="msg msg--sys">
              <Icon name="shield" size="sm" /> {m.text}
            </div>
          ) : m.type === "meetup" ? (
            <div key={i} className="meetcard">
              <div className="kicker">
                <Icon name="pin" size="sm" /> Meeting point
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 30, textTransform: "uppercase", lineHeight: 1 }}>{m.place}</div>
              <div className="muted" style={{ fontSize: 14 }}>{m.line} · public spot, well lit</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn--primary btn--sm"
                  style={{ flex: 1 }}
                  disabled={m.joined}
                  onClick={() => {
                    set({ chats: getState().chats.map((c) => (c.id === id ? { ...c, messages: c.messages.map((x, j) => (j === i ? { ...x, joined: true } : x)) } : c)) });
                    act.send(id, { type: "out", text: `I'm in. See you at ${m.place}.` });
                  }}
                >
                  {m.joined ? "You're in" : "I'm in"}
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => act.route(m.marker)}>
                  <Icon name="route" size="sm" /> Show the way
                </button>
              </div>
            </div>
          ) : (
            <div key={i} className={`msg msg--${m.type}`}>
              {m.type === "in" && chat.kind !== "person" && <div className="msg__from">{nameOf(m.from)}</div>}
              {m.text}
            </div>
          ),
        )}
        <div ref={end} />
      </div>
      <div className="wing">
        {!hasOut && (
          <button onClick={() => sendText(hello)}>
            <Icon name="spark" size="sm" /> {hello}
          </button>
        )}
        {!hasMeet && meet && (
          <button
            onClick={() => {
              act.send(id, { type: "meetup", place: meet.place, marker: meet.marker, line: meet.line, joined: true });
              reply(1);
            }}
          >
            <Icon name="pin" size="sm" /> Meet at {meet.place} · {meet.time}
          </button>
        )}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          sendText(text);
        }}
      >
        <input placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="iconbtn" style={{ background: "var(--accent)", color: "var(--accent-ink)", border: 0 }} aria-label="Send">
          <Icon name="send" />
        </button>
      </form>
    </div>
  );
}
