import { useEffect, useState } from "react";
import { act, reset, set, useStore, type Tab } from "./store";
import { Icon, Toast, Wordmark } from "./ui/kit";
import { Gate } from "./screens/Gate";
import { Today } from "./screens/Today";
import { Lineup } from "./screens/Lineup";
import { MapScreen } from "./screens/MapScreen";
import { Social, ChatThread } from "./screens/Social";
import { Me } from "./screens/Me";
import { StoryStudio } from "./story/StoryStudio";

function Clock() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const i = setInterval(() => setT(new Date()), 15000);
    return () => clearInterval(i);
  }, []);
  return <span>{t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}</span>;
}

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "today", label: "Today", icon: "home" },
  { id: "lineup", label: "Lineup", icon: "lineup" },
  { id: "story", label: "Story", icon: "wand" },
  { id: "map", label: "Map", icon: "map" },
  { id: "social", label: "People", icon: "discover" },
];

function Dock() {
  const tab = useStore((s) => s.tab);
  const unread = useStore((s) => s.chats.filter((c) => c.unread).length);
  return (
    <nav className="dock" aria-label="Main">
      {TABS.map((t) =>
        t.id === "story" ? (
          <button key={t.id} className="dock__center" aria-current={tab === t.id ? "page" : undefined} onClick={() => act.tab(t.id)} aria-label="Story Studio">
            <span className="dock__gem">
              <Icon name={t.icon} />
            </span>
            <span className="dock__center-label">{t.label}</span>
          </button>
        ) : (
          <button key={t.id} className="dock__btn" aria-current={tab === t.id ? "page" : undefined} onClick={() => act.tab(t.id)}>
            <Icon name={t.icon} />
            {t.label}
            {t.id === "social" && unread > 0 && <span className="badge">{unread}</span>}
          </button>
        ),
      )}
    </nav>
  );
}

function AppInside() {
  const s = useStore((x) => x);
  if (!s.signedIn) return <Gate />;
  return (
    <>
      {s.tab === "today" && <Today />}
      {s.tab === "lineup" && <Lineup />}
      {s.tab === "story" && <StoryStudio />}
      {s.tab === "map" && <MapScreen />}
      {s.tab === "social" && <Social />}
      <Dock />
      {s.page === "me" && <Me />}
      {s.openChat && <ChatThread id={s.openChat} />}
    </>
  );
}

export function App() {
  const fest = useStore((s) => s.fest);
  const signedIn = useStore((s) => s.signedIn);
  const age = useStore((s) => s.age);
  useEffect(() => {
    document.documentElement.dataset.fest = fest;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", fest === "bp" ? "#000000" : "#07040D");
  }, [fest]);

  return (
    <div className="stage" data-fest={fest}>
      <aside className="stage__side">
        <Wordmark size={fest === "bp" ? 30 : 22} />
        <div className="stage__brand">
          BANDA<em>.</em>
        </div>
        <p className="stage__line">
          The festival app where everyone is real. Scan your wristband, find your people at the sets you love, and let the AI cut your night into a story worth posting.
        </p>
        <div className="stage__group">
          <span className="stage__label">Festival</span>
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={fest === "bp"} onClick={() => act.fest("bp")}>Beach, Please!</button>
            <button role="tab" aria-selected={fest === "nb"} onClick={() => act.fest("nb")}>NIBIRU</button>
          </div>
        </div>
        {signedIn && (
          <div className="stage__group">
            <span className="stage__label">Wristband</span>
            <div className="seg" role="tablist">
              <button role="tab" aria-selected={age === "adult"} onClick={() => act.signIn("adult")}>18+</button>
              <button role="tab" aria-selected={age === "minor"} onClick={() => act.signIn("minor")}>Under 18</button>
            </div>
          </div>
        )}
        <div className="stage__group">
          <span className="stage__label">Demo</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn--ghost btn--sm" onClick={() => reset()}>
              <Icon name="reset" size="sm" /> Reset
            </button>
            <button className="btn btn--ghost btn--sm" onClick={() => set({ tab: "story", signedIn: true })}>
              <Icon name="wand" size="sm" /> Jump to Story
            </button>
          </div>
        </div>
        <p className="stage__note">Open this page on an iPhone and “Add to Home Screen” to run it full screen. Story Studio uses your real photos and videos.</p>
      </aside>
      <div className="phone">
        <div className="phone__screen">
          <div className="phone__island" />
          <div className="phone__status">
            <Clock />
            <span className="icons">
              <Icon name="signal" />
              <Icon name="wifi" />
              <Icon name="battery" />
            </span>
          </div>
          <div className="app">
            <AppInside />
            <div className="grain" />
            <Toast />
          </div>
        </div>
      </div>
    </div>
  );
}
