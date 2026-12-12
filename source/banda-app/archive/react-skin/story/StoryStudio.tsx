import { useEffect, useMemo, useRef, useState } from "react";
import { D, L } from "../legacy";
import { act, getState, media, toast, useStore } from "../store";
import { Icon, Sheet, Tri } from "../ui/kit";
import { Header } from "../screens/Today";
import { shotFromFile, shotFromUrl, type Shot } from "./media";
import { direct, type Directed, type Edit } from "./director";
import { Reel, TEMPLATES, musicOf, type Template } from "./renderer";
import { BPM } from "./music";
import { Player } from "./player";

type Phase = "pick" | "directing" | "preview";

/* The shots survive leaving the tab (object URLs and decoded elements live here, not in localStorage). */
const session: { shots: Shot[]; directed: Directed | null; template: Template | null } = { shots: [], directed: null, template: null };

async function fontsReady() {
  try {
    await Promise.all(
      ['400 100px "Anton"', '600 40px "Geist Variable"', '800 40px "Geist Variable"', '600 40px "Inter Tight Variable"', '700 40px "Inter Tight Variable"', '800 100px "Inter Tight Variable"'].map((f) => document.fonts.load(f, "AĂȘȚ▼●→")),
    );
  } catch {
    /* fall back to system faces */
  }
}

function meta() {
  const s = getState();
  const day = L.storyDay();
  return {
    fest: s.fest,
    crew: L.myCrew(s).name as string,
    dayLabel: `${day.long} · Costinești`,
    dateStamp: `${day.num.padStart(2, "0")}.07.2026`,
  };
}

function statWord(s: Shot) {
  const st = s.stats;
  if (st.brightness < 0.08) return "too dark";
  if (st.sharpness < 0.05) return "soft focus";
  if (s.kind === "video") return `video · ${Math.round(s.durationS ?? 0)}s`;
  if (st.saturation > 0.45) return "neon";
  if (st.warmth > 0.12) return "golden";
  if (st.brightness < 0.25) return "night";
  return "sharp";
}

/* ───────────────────────── pick ───────────────────────── */
/* Sample shots and a sample cut, so each template card shows a real frame from the reel engine. */
const SAMPLE_KEYS = { bp: ["photo_bp_1", "photo_set_3", "photo_crew_2", "photo_set_5"], nb: ["photo_nibiru_3", "photo_nibiru_1", "photo_crew_3", "photo_nibiru_2"] };
const SAMPLE_CAPS = { bp: ["GATES OPEN", "FRONT LEFT", "BASS FACE", "NO SLEEP"], nb: ["PE PLANETĂ", "ÎNCĂ O TURĂ", "CEA MAI TARE VARĂ", "NOI DOI"] };
const sampleCache: Partial<Record<"bp" | "nb", Promise<Shot[]>>> = {};
function samples(fest: "bp" | "nb") {
  return (sampleCache[fest] ??= Promise.all(SAMPLE_KEYS[fest].map((k) => shotFromUrl(media(k), k))));
}
function sampleEdit(fest: "bp" | "nb", shots: Shot[]): Edit {
  const roles = ["intro", "build", "drop", "peak"] as const;
  return {
    title: fest === "bp" ? "THURSDAY NIGHT" : "VARA PE PLANETĂ",
    subtitle: fest === "bp" ? "Beach, Please! · Costinești 2026" : "24 iun. – 5 sept. 2026 • Costinești",
    vibe: "",
    sequence: shots.map((sh, i) => ({ id: sh.id, caption: SAMPLE_CAPS[fest][i], role: roles[i], beats: i === 0 ? 8 : 4, effect: i === 2 ? "flash" : "punch-in", focusX: sh.stats.focusX, focusY: sh.stats.focusY, startS: 0 })),
    skipped: [],
    notes: [],
    hashtags: [],
  };
}

function TemplateCard({ t, on, onPick }: { t: Template; on: boolean; onPick: () => void }) {
  const fest = useStore((s) => s.fest);
  const cv = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let raf = 0, alive = true;
    (async () => {
      const [shots] = await Promise.all([samples(fest), fontsReady()]);
      if (!alive || !cv.current) return;
      const reel = new Reel(cv.current, new Map(shots.map((x) => [x.id, x])), sampleEdit(fest, shots), t, meta());
      const poster = reel.dropAt + reel.beat * 2.2;
      reel.draw(poster);
      setReady(true);
      if (!on) return;
      // the selected look plays live (no sound), looping from the title to the end of the peak
      const t0 = performance.now();
      let last = 0;
      const loop = (now: number) => {
        if (!alive) return;
        if (now - last > 33) {
          last = now;
          reel.draw(((now - t0) / 1000) % reel.outroStart);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [t, on, fest]);
  return (
    <button className="tpl" aria-pressed={on} onClick={onPick}>
      <div className="tpl__art">
        {!ready && <div className="tpl__skel" />}
        <canvas ref={cv} />
        {on && (
          <span className="tpl__check">
            <Icon name="check" />
          </span>
        )}
        <span className="tag tpl__music">
          <Icon name="music" size="sm" /> {musicOf(t, fest) === "trap" ? "Trap" : "House"} · {BPM[musicOf(t, fest)]}
        </span>
      </div>
      <div className="tpl__name">{t.name}</div>
      <div className="tpl__line">{t.line}</div>
    </button>
  );
}

function Pick({ shots, setShots, template, setTemplate, onCut }: { shots: Shot[]; setShots: (s: Shot[]) => void; template: Template; setTemplate: (t: Template) => void; onCut: () => void }) {
  const fest = useStore((s) => s.fest);
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(0);
  const list = TEMPLATES.filter((t) => t.fest.includes(fest));

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const arr = Array.from(files).slice(0, 16 - shots.length);
    setLoading(arr.length);
    const out: Shot[] = [];
    for (const f of arr) {
      const s = await shotFromFile(f);
      if (s) out.push(s);
      setLoading((n) => n - 1);
    }
    if (out.length < arr.length) toast(`${arr.length - out.length} file(s) couldn't be opened`);
    setShots([...shots, ...out]);
  };
  const addDemo = async () => {
    const f = D.festivals[fest];
    const g = D.story.gallery as { art: string; big: string }[];
    setLoading(g.length);
    const out: Shot[] = [];
    for (const it of g) {
      const key = it.art.startsWith("fest:") ? f.photos[Number(it.art.slice(5))] : it.art;
      out.push(await shotFromUrl(media(key), it.big));
      setLoading((n) => n - 1);
    }
    setShots([...shots, ...out].slice(0, 16));
  };

  return (
    <div className="scroll">
      <Header title={<>Story<em>.</em></>} />
      <div className="studio-hero">
        {fest === "bp" && <Tri />}
        <span className="ai-pill">
          <Icon name="spark" size="sm" /> AI director · Claude
        </span>
        {fest === "bp" ? (
          <h2 className="studio-hero__title">
            Your night,
            <br />
            cut to the <em>beat</em>
          </h2>
        ) : (
          <h2 className="studio-hero__title">
            <em>Noaptea ta,</em>
            <br />
            pe ritm
          </h2>
        )}
        <p className="studio-hero__line">Drop in your photos and videos. The AI picks the best moments, puts your best shot on the drop and titles it. Then post it.</p>
      </div>

      <div className="section"><span>1 · Pick a <em>look</em></span></div>
      <div className="tpls">
        {list.map((t) => (
          <TemplateCard key={t.id} t={t} on={t.id === template.id} onPick={() => setTemplate(t)} />
        ))}
      </div>

      <div className="section">
        <span>2 · Your <em>shots</em></span> <small>{shots.length} / 16</small>
      </div>
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
      <div className="tray">
        <button className="shot shot--add" onClick={() => fileRef.current?.click()}>
          <Icon name="camera" />
          Add photos
          <br />& videos
        </button>
        {shots.map((s) => (
          <div key={s.id} className="shot">
            <img src={s.thumb} alt="" />
            <button className="shot__x" aria-label="Remove" onClick={() => setShots(shots.filter((x) => x !== s))}>
              <Icon name="x" />
            </button>
            {s.kind === "video" && (
              <span className="tag shot__badge">
                <Icon name="play" size="sm" /> {Math.round(s.durationS ?? 0)}s
              </span>
            )}
          </div>
        ))}
        {Array.from({ length: loading }).map((_, i) => (
          <div key={`l${i}`} className="shot dshot--scan" />
        ))}
      </div>
      {shots.length === 0 && (
        <button className="btn btn--ghost btn--block" style={{ marginTop: 10 }} onClick={addDemo}>
          <Icon name="image" /> Use last night's camera roll (demo)
        </button>
      )}

      <div className="studio-cta">
        <button className={`btn btn--primary btn--block ${shots.length >= 3 ? "btn--breathe" : ""}`} disabled={shots.length < 3 || loading > 0} onClick={onCut}>
          <Icon name="wand" /> {shots.length < 3 ? `Add at least ${3 - shots.length} more` : `Cut my story · ${shots.length} shots`}
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 12, lineHeight: 1.5 }}>
        <Icon name="shield" size="sm" /> Your videos stay on your phone. Only small stills go to the AI, and nothing is posted until you share it.
      </p>
    </div>
  );
}

/* ───────────────────────── directing ───────────────────────── */
function Directing({ shots, directed, onDone }: { shots: Shot[]; directed: Directed | null; onDone: () => void }) {
  const [scan, setScan] = useState(0);
  const [notesShown, setNotesShown] = useState(0);
  useEffect(() => {
    if (directed) return;
    const i = setInterval(() => setScan((n) => n + 1), 380);
    return () => clearInterval(i);
  }, [directed]);
  useEffect(() => {
    if (!directed) return;
    const notes = directed.edit.notes.length;
    if (notesShown < notes) {
      const t = setTimeout(() => setNotesShown((n) => n + 1), notesShown === 0 ? 500 : 750);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onDone, 1600);
    return () => clearTimeout(t);
  }, [directed, notesShown, onDone]);

  const order = directed ? new Map(directed.edit.sequence.map((c, i) => [c.id, { n: i + 1, role: c.role }])) : null;
  const skipped = directed ? new Set(directed.edit.skipped.map((s) => s.id)) : null;
  const fest = useStore((s) => s.fest);
  return (
    <div className="directing">
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <div className="brain">
          <Icon name={directed ? "check" : "spark"} />
        </div>
        <div>
          <div className="kicker">{directed ? (directed.source === "claude" ? "Cut by Claude" : "Cut on your phone") : "AI director"}</div>
          <div className="directing__title">
            {directed ? directed.edit.title : "Watching your night…"}
          </div>
        </div>
      </div>
      <div className="dgrid">
        {shots.map((s, i) => {
          const o = order?.get(s.id);
          const sk = skipped?.has(s.id) || (order && !o);
          const scanned = !directed && i <= scan % (shots.length + 4);
          return (
            <div key={s.id} className={`dshot ${!directed && scan % shots.length === i ? "dshot--scan" : ""} ${o ? "dshot--keep" : ""} ${sk ? "dshot--skip" : ""}`}>
              <img src={s.thumb} alt="" />
              {o && <span className="dshot__n">{o.n}</span>}
              {o ? <span className="dshot__role">{o.role}</span> : scanned && !sk && <span className="dshot__stat">{statWord(s)}</span>}
            </div>
          );
        })}
      </div>
      <div className="notes">
        {!directed && (
          <>
            <div className="note">
              <Icon name="eye_off" size="sm" /> Looking for the sharpest, loudest moments
            </div>
            <div className="note" style={{ animationDelay: "0.6s" }}>
              <Icon name="music" size="sm" /> Finding the drop
            </div>
          </>
        )}
        {directed?.edit.notes.slice(0, notesShown).map((n, i) => (
          <div key={i} className="note">
            <Icon name="spark" size="sm" /> {n}
          </div>
        ))}
        {directed?.message && <div className="note muted" style={{ fontSize: 12 }}>{directed.message}</div>}
      </div>
      {directed && (
        <button className="btn btn--primary btn--block" style={{ marginTop: "auto" }} onClick={onDone}>
          <Icon name="play" /> Watch it
        </button>
      )}
    </div>
  );
}

/* ───────────────────────── preview + export ───────────────────────── */
function Preview({ shots, directed, template, setTemplate, setEdit, onBack, onRecut }: {
  shots: Shot[]; directed: Directed; template: Template; setTemplate: (t: Template) => void; setEdit: (e: Edit) => void; onBack: () => void; onRecut: () => void;
}) {
  const fest = useStore((s) => s.fest);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rec, setRec] = useState<null | number>(null);
  const [file, setFile] = useState<File | null>(null);
  const [captions, setCaptions] = useState(false);
  const shotMap = useMemo(() => new Map(shots.map((s) => [s.id, s])), [shots]);
  const reel = useMemo(() => (canvas.current ? new Reel(canvas.current, shotMap, directed.edit, template, meta()) : null), [shotMap, directed, template, canvas.current]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, force] = useState(0);
  useEffect(() => force(1), []);

  useEffect(() => {
    if (!reel || !canvas.current) return;
    if (import.meta.env.DEV) (window as unknown as { __reel?: Reel }).__reel = reel;
    const p = player.current ?? new Player(reel, canvas.current);
    p.stop();
    p.setReel(reel);
    p.onTime = (t) => setTime(t);
    p.onEnd = () => {
      setPlaying(false);
      setTimeout(() => reel.draw(Math.min(1.2, reel.total)), 400);
    };
    player.current = p;
    setPlaying(false);
    reel.draw(Math.min(1.2, reel.total));
    setTime(0);
  }, [reel]);
  useEffect(() => () => player.current?.stop(), []);

  const toggle = async () => {
    const p = player.current;
    if (!p || rec !== null) return;
    if (p.isPlaying) {
      p.stop();
      setPlaying(false);
    } else {
      setPlaying(true);
      await p.play();
      if (!getState().tasksDone.includes("story")) act.doTask("story");
    }
  };

  const exportIt = async () => {
    const p = player.current;
    if (!p || !reel) return;
    setFile(null);
    setRec(0);
    setPlaying(true);
    const prev = p.onTime;
    p.onTime = (t, total) => (setTime(t), setRec(Math.round((t / total) * 100)));
    try {
      const f = await p.record();
      setFile(f);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed");
    } finally {
      p.onTime = prev;
      setRec(null);
      setPlaying(false);
    }
  };

  const share = async () => {
    if (!file) return;
    const caption = `${directed.edit.title} · ${directed.edit.hashtags.map((h) => "#" + h).join(" ")}`;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: directed.edit.title, text: caption });
        toast("Shared · see you in the comments");
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    toast(`Saved ${file.name}`);
  };

  const segs = reel?.segs ?? [];
  const total = reel?.total ?? 1;
  const list = TEMPLATES.filter((t) => t.fest.includes(fest));

  return (
    <div className="scroll">
      <div className="topbar">
        <button className="iconbtn" onClick={onBack} aria-label="Back">
          <Icon name="chevron-left" />
        </button>
        <span className="ai-pill">
          <Icon name="spark" size="sm" /> {directed.source === "claude" ? "Cut by Claude" : "Cut on your phone"}
        </span>
        <button className="iconbtn" onClick={onRecut} aria-label="Re-cut">
          <Icon name="reset" />
        </button>
      </div>
      <div className="player">
        <canvas ref={canvas} />
        <div className="player__bars">
          {segs.map((s, i) => (
            <span key={i}>
              <i style={{ width: `${Math.max(0, Math.min(1, (time - s.start) / s.dur)) * 100}%` }} />
            </span>
          ))}
          <span>
            <i style={{ width: `${reel ? Math.max(0, Math.min(1, (time - reel.outroStart) / (total - reel.outroStart))) * 100 : 0}%` }} />
          </span>
        </div>
        <button className="player__tap" onClick={toggle} aria-label={playing ? "Stop" : "Play"}>
          {!playing && rec === null && (
            <span className="player__play">
              <Icon name="play" />
            </span>
          )}
        </button>
        {rec !== null && (
          <div className="player__rec">
            <span className="tag tag--accent">
              <span className="live-dot" style={{ background: "#000" }} /> Rendering 1080×1920 · {rec}%
            </span>
            <div className="meter">
              <div className="meter__fill" style={{ width: `${rec}%` }} />
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        <div className="directing__title">{directed.edit.title}</div>
        <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
          {directed.edit.vibe} · {Math.round(total)}s · {segs.length} shots
        </div>
      </div>

      <div className="stylebar">
        {list.map((t) => (
          <button key={t.id} className="chip" aria-pressed={t.id === template.id} onClick={() => (setFile(null), setTemplate(t))} disabled={rec !== null}>
            <span className="swatch" style={{ background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})` }} /> {t.name}
          </button>
        ))}
        <button className="chip" onClick={() => setCaptions(true)} disabled={rec !== null}>
          <Icon name="edit" size="sm" /> Captions
        </button>
      </div>

      {!file ? (
        <button className="btn btn--primary btn--block" style={{ marginTop: 18 }} onClick={exportIt} disabled={rec !== null}>
          <Icon name="download" /> {rec !== null ? `Rendering… ${rec}%` : "Export · 1080×1920 with music"}
        </button>
      ) : (
        <div className="result" style={{ marginTop: 18 }}>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn--primary" style={{ flex: 1 }} onClick={share}>
              <Icon name="share" /> Share to Stories
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(file);
                a.download = file.name;
                a.click();
              }}
            >
              <Icon name="download" /> Save
            </button>
          </div>
          <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
            {file.name} · {(file.size / 1e6).toFixed(1)} MB · {directed.edit.hashtags.map((h) => "#" + h).join(" ")}
          </p>
        </div>
      )}

      {captions && (
        <Sheet onClose={() => setCaptions(false)}>
          <div className="sheet__title">Captions</div>
          <div className="capedit">
            <span className="kicker" style={{ width: 44 }}>Title</span>
            <input defaultValue={directed.edit.title} maxLength={22} onBlur={(e) => setEdit({ ...directed.edit, title: e.target.value.toUpperCase() || directed.edit.title })} />
          </div>
          {directed.edit.sequence.map((c, i) => (
            <div key={c.id} className="capedit">
              <img src={shotMap.get(c.id)?.thumb} alt="" />
              <input
                defaultValue={c.caption}
                maxLength={18}
                onBlur={(e) => setEdit({ ...directed.edit, sequence: directed.edit.sequence.map((x, j) => (j === i ? { ...x, caption: e.target.value.toUpperCase() } : x)) })}
              />
            </div>
          ))}
          <button className="btn btn--primary btn--block" style={{ marginTop: 14 }} onClick={() => setCaptions(false)}>
            Done
          </button>
        </Sheet>
      )}
    </div>
  );
}

/* ───────────────────────── the screen ───────────────────────── */
export function StoryStudio() {
  const fest = useStore((s) => s.fest);
  const [shots, setShotsState] = useState<Shot[]>(session.shots);
  const [phase, setPhase] = useState<Phase>(session.directed ? "preview" : "pick");
  const [directed, setDirected] = useState<Directed | null>(session.directed);
  const def = TEMPLATES.find((t) => t.fest.includes(fest))!;
  const [template, setTemplateState] = useState<Template>(session.template && session.template.fest.includes(fest) ? session.template : def);

  useEffect(() => {
    if (!template.fest.includes(fest)) setTemplateState(def);
  }, [fest]); // eslint-disable-line react-hooks/exhaustive-deps

  const setShots = (s: Shot[]) => {
    session.shots = s;
    setShotsState(s);
  };
  const setTemplate = (t: Template) => {
    session.template = t;
    setTemplateState(t);
  };
  const setDir = (d: Directed | null) => {
    session.directed = d;
    setDirected(d);
  };

  const cut = async () => {
    setDir(null);
    setPhase("directing");
    const [d] = await Promise.all([direct(shots, fest, template.name, meta().crew, L.storyDay().long), fontsReady(), new Promise((r) => setTimeout(r, 2200))]);
    setDir(d);
  };

  if (phase === "directing") return <Directing shots={shots} directed={directed} onDone={() => setPhase("preview")} />;
  if (phase === "preview" && directed)
    return (
      <Preview
        shots={shots}
        directed={directed}
        template={template}
        setTemplate={setTemplate}
        setEdit={(e) => setDir({ ...directed, edit: e })}
        onBack={() => setPhase("pick")}
        onRecut={cut}
      />
    );
  return <Pick shots={shots} setShots={setShots} template={template} setTemplate={setTemplate} onCut={cut} />;
}
