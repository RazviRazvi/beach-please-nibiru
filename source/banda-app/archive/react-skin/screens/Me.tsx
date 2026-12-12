import { D, L } from "../legacy";
import { reset, set, toast, useStore } from "../store";
import { BackBar, Icon } from "../ui/kit";

/* A deterministic QR-looking pattern from the band code (illustrative, not a scannable QR). */
function FauxQR({ seed }: { seed: string }) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const N = 25;
  const cells: boolean[] = [];
  for (let i = 0; i < N * N; i++) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    cells.push((h & 3) === 0 || (h & 7) === 1);
  }
  const finder = (x: number, y: number) => {
    for (const [fx, fy] of [[0, 0], [N - 7, 0], [0, N - 7]]) {
      const dx = x - fx, dy = y - fy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5) ? 1 : 0;
    }
    return -1;
  };
  return (
    <svg viewBox={`0 0 ${N} ${N}`} style={{ width: "100%", height: "100%" }} shapeRendering="crispEdges">
      {cells.map((on, i) => {
        const x = i % N, y = Math.floor(i / N), f = finder(x, y);
        return (f === 1 || (f === -1 && on)) && <rect key={i} x={x} y={y} width="1" height="1" fill="#000" />;
      })}
    </svg>
  );
}

export function Me() {
  const s = useStore((x) => x);
  const f = D.festivals[s.fest];
  const code = s.age === "minor" ? f.bandCodeMinor : f.bandCode;
  const perks = L.perksOf(s.claimed).map((n: number) => L.rewardOf(L.passLevel(n), s));
  return (
    <div className="fullpage">
      <BackBar title="My wristband" onBack={() => set({ page: null })} />
      <div className="scroll" style={{ paddingTop: 6 }}>
        <div className="band">
          <div className="kicker">{f.name} · 2026</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 40, textTransform: "uppercase", lineHeight: 1, margin: "6px 0" }}>Sasha</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 16px" }}>
            <span className="tag">General Access</span>
            <span className="tag tag--accent">{s.age === "minor" ? "Under 18" : "18+ verified"}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div className="muted" style={{ fontSize: 12 }}>Balance</div>
              <div className="band__code">{s.balance} LEI</div>
            </div>
            <div className="muted" style={{ fontSize: 13, letterSpacing: "0.1em" }}>{code}</div>
          </div>
        </div>
        <div className="qr" style={{ marginTop: 18 }}>
          <FauxQR seed={code} />
        </div>
        <p className="muted" style={{ textAlign: "center", fontSize: 13, marginTop: 0 }}>Show this at the gate or a top-up point</p>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn--primary" style={{ flex: 1 }} onClick={() => (set({ balance: s.balance + 100 }), toast(s.age === "minor" ? "Asked your guardian · approved" : "+100 lei · paid with Apple Pay"))}>
            <Icon name="plus" /> Top up 100 lei
          </button>
        </div>
        <div className="section">Your perks <small>{perks.length}</small></div>
        <div className="card card--flush">
          {perks.length === 0 && <div className="row muted">Claim Battle Pass levels to earn perks.</div>}
          {perks.map((p: { short: string; line: string; icon: string }) => (
            <div key={p.short} className="row">
              <span className="task__ic"><Icon name={p.icon} /></span>
              <div className="row__main">
                <div className="row__title">{p.short}</div>
                <div className="row__sub">{p.line}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="section">Safety</div>
        <div className="card card--flush">
          <button className="row" onClick={() => toast("Help is on the way · medical tent notified")}>
            <span className="task__ic" style={{ color: "#FF5A5A" }}><Icon name="medical" /></span>
            <div className="row__main"><div className="row__title">I need help now</div><div className="row__sub">Sends your nearest landmark to the festival team</div></div>
          </button>
          <button className="row" onClick={() => toast("Shared with your crew until 06:00")}>
            <span className="task__ic"><Icon name="users" /></span>
            <div className="row__main"><div className="row__title">Share my meetups with my crew</div><div className="row__sub">They see where and when, never live location</div></div>
          </button>
        </div>
        <button className="btn btn--ghost btn--block" style={{ marginTop: 22 }} onClick={() => reset()}>
          <Icon name="logout" /> Disconnect wristband
        </button>
      </div>
    </div>
  );
}
