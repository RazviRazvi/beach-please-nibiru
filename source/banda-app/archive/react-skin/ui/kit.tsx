import { useEffect, useState, type ReactNode } from "react";
import { ICONS, D } from "../legacy";
import { useStore } from "../store";

export function Icon({ name, size, className = "" }: { name: string; size?: "sm" | "lg"; className?: string }) {
  const cls = [size ? `icon--${size}` : "", className].filter(Boolean).join(" ");
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: ICONS.svg(name, cls) }} />;
}

export function Ticker({ items, flat = false, variant = "bar" }: { items?: string[]; flat?: boolean; variant?: "bar" | "marquee" }) {
  const fest = useStore((s) => s.fest);
  const words = items ?? (fest === "bp"
    ? ["Beach, Please! 2026", "8–12 July", "Nibiru, Costinești", "The world's largest hip-hop festival", "Find your people"]
    : ["Stațiunea NIBIRU", "24 iun – 5 sept", "Costinești", "Cea mai mare destinație de distracție din Europa", "Find your people"]);
  const run = [...words, ...words, ...words];
  return (
    <div className={variant === "marquee" ? "marquee" : `ticker ${flat ? "ticker--flat" : ""}`} aria-hidden="true">
      <div className="ticker__track">
        {[...run, ...run].map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>
    </div>
  );
}

/** The festival's own wordmark, rebuilt in type: Beach, Please! = stacked poster caps over the green ▼; NIBIRU = ringed planet + wide caps. */
export function Wordmark({ size = 22, fest: forced }: { size?: number; fest?: "bp" | "nb" }) {
  const cur = useStore((s) => s.fest);
  const fest = forced ?? cur;
  if (fest === "bp")
    return (
      <span className="wm wm--bp" style={{ fontSize: size }} aria-label="Beach, Please!">
        <span className="wm__tri" />
        <span className="wm__l">Beach,</span>
        <span className="wm__l">Please!</span>
      </span>
    );
  return (
    <span className="wm wm--nb" style={{ fontSize: size }} aria-label="NIBIRU">
      <PlanetMark size={size * 1.15} />
      NIBIRU
    </span>
  );
}

export function PlanetMark({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="8.5" stroke={color} strokeWidth="3" />
      <path d="M3.5 21.5C1.2 18.6 7 13.4 16.2 10.4 25.4 7.4 31.6 8.2 30 11.6" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** The official app's magenta ▼. */
export function Tri({ style }: { style?: React.CSSProperties }) {
  return <span className="tri" style={style} aria-hidden="true" />;
}

/** Countdown tiles, as on both festival sites. `to` is "HH:MM" today (rolls to tomorrow once passed, unless it is live). */
export function Countdown({ to, labels = ["Hrs", "Min", "Sec"] }: { to: string; labels?: string[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const [h, m] = to.split(":").map(Number);
  const t = new Date(now);
  t.setHours(h < 6 ? h + 24 : h, m, 0, 0);
  let left = Math.max(0, Math.floor((t.getTime() - now) / 1000));
  if (left > 20 * 3600) left = 0;
  const parts = [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60];
  if (left === 0)
    return (
      <span className="tag tag--accent" style={{ height: 30, fontSize: 12 }}>
        <span className="live-dot" style={{ background: "currentColor", boxShadow: "none" }} /> On stage now
      </span>
    );
  return (
    <div className="count" role="timer">
      {parts.map((v, i) => (
        <div key={i} className="count__cell">
          <b>{String(v).padStart(2, "0")}</b>
          <small>{labels[i]}</small>
        </div>
      ))}
    </div>
  );
}

export function Planet({ style, spin = true }: { style?: React.CSSProperties; spin?: boolean }) {
  return (
    <div className={`planet ${spin ? "planet--spin" : ""}`} style={style} aria-hidden="true">
      <div className="planet__ring planet__ring--back" />
      <div className="planet__ball" />
      <div className="planet__ring" />
    </div>
  );
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet__grab" />
        {children}
      </div>
    </>
  );
}

export function Toast() {
  const t = useStore((s) => s.toast);
  if (!t) return null;
  return (
    <div className="toast" key={t.key} role="status">
      {t.text}
    </div>
  );
}

export const STAGE_COLOR: Record<string, string> = { main: "#00FF00", essence: "#FFAA2B", arena: "#3CC8FF" };

export function BackBar({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <div className="backbar">
      <button className="iconbtn" onClick={onBack} aria-label="Back">
        <Icon name="chevron-left" />
      </button>
      <h2>{title}</h2>
      {right}
    </div>
  );
}
