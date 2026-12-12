import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

export interface TipRow { label: string; value: string; color?: string }
export interface TipData { x: number; y: number; title: string; rows: TipRow[] }
let current: TipData | null = null;
const subs = new Set<() => void>();
export const showTip = (t: TipData | null) => { if (t === current) return; current = t; subs.forEach((f) => f()); };
/** Puts the tooltip above an element: used for keyboard focus. */
export const tipAt = (el: Element, title: string, rows: TipRow[]) => {
  const r = el.getBoundingClientRect();
  showTip({ x: r.left + Math.min(r.width, 320) / 2, y: r.top, title, rows });
};
/** Hover and focus handlers for a mark that is its own hit target. */
export const tipProps = (title: string, rows: TipRow[]) => ({
  onPointerMove: (e: React.PointerEvent) => showTip({ x: e.clientX, y: e.clientY, title, rows }),
  onPointerLeave: () => showTip(null),
  onFocus: (e: React.FocusEvent) => tipAt(e.currentTarget, title, rows),
  onBlur: () => showTip(null),
});

export function TipLayer() {
  const t = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    if (!t || !ref.current) return;
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, t.x + 14 + w > window.innerWidth ? t.x - w - 14 : t.x + 14));
    const top = Math.max(8, t.y - h - 12 < 8 ? t.y + 18 : t.y - h - 12);
    setPos({ left, top });
  }, [t]);
  return (
    <div className="tip" ref={ref} role="status" hidden={!t} style={pos}>
      {t && <>
        <div className="tip-title">{t.title}</div>
        {t.rows.map((r, i) => (
          <div className="tip-row" key={i}>
            {r.color ? <i style={{ background: r.color }} /> : <i className="none" />}
            <b>{r.value}</b><span>{r.label}</span>
          </div>
        ))}
      </>}
    </div>
  );
}
