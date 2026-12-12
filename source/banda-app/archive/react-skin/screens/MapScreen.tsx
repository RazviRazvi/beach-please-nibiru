import { useEffect, useRef, useState } from "react";
import { D, L, MAP } from "../legacy";
import { act, getState, set, useStore } from "../store";
import { Icon, Sheet } from "../ui/kit";

type Marker = { id: string; cat: string; name: string; line?: string; x: number; y: number; stageId?: string; needs?: string };

export function MapScreen() {
  const fest = useStore((s) => s.fest);
  const routeTo = useStore((s) => s.routeTo);
  const focus = useStore((s) => s.mapFocus);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [selected, setSelected] = useState<string | null>(null);
  const [filters, setFilters] = useState<string[]>(D.map.defaultFilters.slice());
  const [tilt, setTilt] = useState<"3d" | "top">("3d");

  useEffect(() => {
    if (!host.current) return;
    const el = document.createElement("div");
    el.className = "map-host";
    host.current.appendChild(el);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let m: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      m = MAP.create(el, {
        data: D.map,
        festival: getState().fest,
        theme: "dark",
        filters: filters.slice(),
        motion: !reduce,
        live: L.liveStages(),
        onSelect: (id: string | null) => setSelected(id),
        reports: {},
        going: [],
      });
    } catch (e) {
      console.error("map failed", e);
      return;
    }
    map.current = m;
    m.resize?.();
    m.start?.();
    const s = getState();
    if (s.mapFocus) {
      m.focus?.(s.mapFocus);
      m.select?.(s.mapFocus);
    }
    if (s.routeTo) m.setRoute?.(s.routeTo);
    return () => {
      m.destroy?.();
      el.remove();
      map.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => void map.current?.setFestival?.(fest), [fest]);
  useEffect(() => void map.current?.setFilters?.(filters.slice()), [filters]);
  useEffect(() => {
    if (!map.current) return;
    if (routeTo) map.current.setRoute?.(routeTo);
    else map.current.clearRoute?.();
  }, [routeTo]);
  useEffect(() => {
    if (focus && map.current) {
      map.current.focus?.(focus);
      map.current.select?.(focus);
    }
  }, [focus]);

  const marker: Marker | null = selected ? L.markerById(selected) : null;
  const routeMarker: Marker | null = routeTo ? L.markerById(routeTo) : null;
  const toggleCat = (id: string) => setFilters((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  return (
    <>
      <div className="mapwrap" ref={host} style={{ background: "var(--bg)" }} />
      <div className="mapui">
        <div className="topbar" style={{ marginBottom: 10 }}>
          <h1 className="title" style={{ textShadow: "0 2px 20px #000" }}>Map</h1>
          <span className="tag">
            <span className="live-dot" /> {L.liveSets().length} stages live
          </span>
        </div>
        <div className="chips">
          {D.map.cats.map((c: { id: string; label: string; icon: string }) => (
            <button key={c.id} className="chip" aria-pressed={filters.includes(c.id)} onClick={() => toggleCat(c.id)} style={{ backdropFilter: "blur(10px)" }}>
              <Icon name={c.icon} size="sm" /> {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mapctl">
        <button className="iconbtn" aria-label="Find me" onClick={() => map.current?.locate?.()}>
          <Icon name="locate" />
        </button>
        <button
          className="iconbtn"
          aria-label="Tilt"
          onClick={() => {
            const t = tilt === "3d" ? "top" : "3d";
            setTilt(t);
            map.current?.setTilt?.(t);
          }}
        >
          <Icon name={tilt === "3d" ? "layers" : "cube"} />
        </button>
        <button className="iconbtn" aria-label="Reset view" onClick={() => map.current?.reset?.()}>
          <Icon name="compass" />
        </button>
      </div>
      {routeMarker && (
        <div className="routepill">
          <Icon name="walk" />
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {L.walkMin(routeMarker)} min walk · {L.markerName(routeMarker, fest)}
          </span>
          <button className="iconbtn" style={{ width: 34, height: 34, background: "rgba(0,0,0,0.2)", border: 0 }} aria-label="Cancel route" onClick={() => set({ routeTo: null })}>
            <Icon name="x" size="sm" />
          </button>
        </div>
      )}
      {marker && (
        <Sheet
          onClose={() => {
            setSelected(null);
            map.current?.select?.(null);
          }}
        >
          <div className="kicker">{L.catOf(marker.cat)?.one}</div>
          <div className="sheet__title">{L.markerName(marker, fest)}</div>
          <p className="muted" style={{ marginTop: 0 }}>{L.placeLine ? L.placeLine(marker, fest, {}) : marker.line}</p>
          <button
            className="btn btn--primary btn--block"
            onClick={() => {
              act.route(marker.id);
              setSelected(null);
            }}
          >
            <Icon name="route" /> Show the way · {L.walkMin(marker)} min
          </button>
        </Sheet>
      )}
    </>
  );
}
