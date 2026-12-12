/* The mockup's proven data, rules, icons and 3D map, loaded in order. Each file is a plain IIFE that sets window.V6_*. */
import "./data.js";
import "./logic.js";
import "./icons.js";
import "./map.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const w = window as Any;
export const D: Any = w.V6_DATA;
export const L: Any = w.V6_LOGIC;
export const ICONS: { svg: (name: string, cls?: string) => string; names: string[] } = w.V6_ICONS;
export const MAP: { create: (host: HTMLElement, opts: Any) => Any } = w.V6_MAP;
