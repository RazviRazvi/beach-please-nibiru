/* Seeded randomness. Every number is a pure function of SEED and a name, so the same screen always shows the same numbers,
   whatever order things are computed in. */
export const SEED = "banda-2026";

export function hash(key: string): number {
  const s = `${SEED}|${key}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
/** 0..1 */
export const rnd = (key: string) => hash(key) / 4294967296;
export const between = (key: string, a: number, b: number) => a + (b - a) * rnd(key);
export const pick = <T,>(key: string, list: readonly T[]): T => list[hash(key) % list.length];
export const gauss = (x: number, mid: number, width: number) => Math.exp(-((x - mid) ** 2) / (2 * width * width));
