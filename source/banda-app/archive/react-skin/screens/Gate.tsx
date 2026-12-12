import { useEffect, useState } from "react";
import { D } from "../legacy";
import { act, media, useStore } from "../store";
import { Icon, Sheet, Ticker, Wordmark } from "../ui/kit";

type Step = "idle" | "scanning" | "found" | "code";

export function Gate() {
  const fest = useStore((s) => s.fest);
  const f = D.festivals[fest];
  const [step, setStep] = useState<Step>("idle");
  const [age, setAge] = useState<"adult" | "minor">("adult");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (step === "scanning") {
      const t = setTimeout(() => setStep("found"), 1700);
      return () => clearTimeout(t);
    }
    if (step === "found") {
      try {
        navigator.vibrate?.([30, 40, 60]);
      } catch {
        /* no haptics */
      }
    }
  }, [step]);

  const pattern = /^(BP|NB)26-(U18-)?\d{3,4}$/i;
  const submitCode = () => {
    if (!pattern.test(code.trim())) return;
    setAge(/U18/i.test(code) ? "minor" : "adult");
    setStep("found");
  };

  return (
    <div className="gate">
      {fest === "bp" ? (
        <div className="gate__media thermal">
          <img className="gate__photo" src={media("photo_bp_wide")} alt="" />
          <div className="gate__shade" />
        </div>
      ) : (
        <div className="gate__frame">
          <img src={media("photo_nibiru_4")} alt="" />
        </div>
      )}
      <div className="gate__top">
        <Wordmark size={fest === "bp" ? 22 : 18} />
        <span className="tag">
          <span className="live-dot" /> Live
        </span>
      </div>
      <div className="gate__body">
        {fest === "bp" ? (
          <>
            <div className="hero__meta">{f.dates} <i>▼</i> {f.place}</div>
            <h1 className="gate__word">
              Find your
              <br />
              <em>people</em>
            </h1>
          </>
        ) : (
          <>
            <div className="kicker">Stațiunea NIBIRU · 24 iun. – 5 sept. 2026</div>
            <h1 className="gate__word">
              <em>The resort planet,</em>
              <br />
              now with your people
            </h1>
          </>
        )}
        <div style={{ margin: "0 -20px 18px" }}>
          <Ticker items={fest === "bp" ? ["Everyone here is real", "Scan your wristband", "Match at the sets you love", "AI cuts your story"] : ["Everyone here is real", "Scan your wristband", "Find your crew", "AI cuts your story"]} />
        </div>
        <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.45, margin: "0 0 18px", maxWidth: 330 }}>
          Everyone here is real: you get in with your wristband. Find your people at the sets you love, then turn your night into a story.
        </p>
        <button className="btn btn--primary btn--block btn--breathe" onClick={() => setStep("scanning")}>
          <Icon name="scan" /> Scan my wristband
        </button>
        <button className="btn btn--block" style={{ color: "var(--text-2)", marginTop: 4 }} onClick={() => setStep("code")}>
          Enter the code instead
        </button>
      </div>

      {(step === "scanning" || step === "found") && (
        <Sheet onClose={() => setStep("idle")}>
          {step === "scanning" ? (
            <>
              <div className="sheet__title" style={{ textAlign: "center" }}>Hold it near the top</div>
              <p className="muted" style={{ textAlign: "center", margin: 0 }}>Bring your wristband to the top of your iPhone.</p>
              <div className="scanner">
                <span className="scanner__ring" />
                <span className="scanner__ring" />
                <span className="scanner__ring" />
                <div className="scanner__band">
                  <Icon name="band" /> {fest === "bp" ? "BP" : "NB"} 2026
                </div>
              </div>
              <div className="seg" style={{ marginBottom: 6 }}>
                <button aria-selected={age === "adult"} onClick={() => setAge("adult")}>Demo band · 18+</button>
                <button aria-selected={age === "minor"} onClick={() => setAge("minor")}>Demo band · Under 18</button>
              </div>
            </>
          ) : (
            <div className="welcome">
              <div className="welcome__check">
                <Icon name="check" />
              </div>
              <div className="sheet__title">Welcome, Sasha</div>
              <p className="muted" style={{ margin: "0 0 6px" }}>
                General Access · {age === "adult" ? "18+ verified at check-in" : "Under 18 · safe mode on"}
              </p>
              <p style={{ fontSize: 13, color: "var(--text-2)", margin: "0 0 20px" }}>
                {age === "adult" ? "Your 4 saved sets are already in your plan." : "You add friends face to face only. Your crew chat is ready."}
              </p>
              <button className="btn btn--primary btn--block" onClick={() => act.signIn(age)}>
                Let's go <Icon name="arrow-right" />
              </button>
            </div>
          )}
        </Sheet>
      )}

      {step === "code" && (
        <Sheet onClose={() => setStep("idle")}>
          <div className="sheet__title">Wristband code</div>
          <p className="muted" style={{ marginTop: 0 }}>It's printed inside the band, under the chip.</p>
          <input
            className="input"
            autoFocus
            placeholder={f.bandCode}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitCode()}
          />
          <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
            <button className="chip" onClick={() => setCode(f.bandCode)}>{f.bandCode}</button>
            <button className="chip" onClick={() => setCode(f.bandCodeMinor)}>{f.bandCodeMinor}</button>
          </div>
          <button className="btn btn--primary btn--block" disabled={!pattern.test(code.trim())} onClick={submitCode}>
            Connect wristband
          </button>
        </Sheet>
      )}
    </div>
  );
}
