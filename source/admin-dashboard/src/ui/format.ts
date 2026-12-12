const nf = new Intl.NumberFormat("en-GB");
export const int = (n: number) => nf.format(Math.round(n));
export const compact = (n: number) => {
  const a = Math.abs(n);
  if (a < 10_000) return int(n);
  if (a < 999_500) return `${trim(n / 1000, a < 99_950 ? 1 : 0)}K`;
  return `${trim(n / 1_000_000, a < 99_950_000 ? 2 : 0)}M`;
};
const trim = (n: number, d: number) => n.toFixed(d).replace(/\.?0+$/, d ? "" : "$&");
export const eur = (n: number) => `€${int(n)}`;
export const eurShort = (n: number) => `€${compact(n)}`;
export const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${int(n)} ${n === 1 ? one : many}`;

/** Round tick values from zero to just above the largest value. */
export function ticks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count, p = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw && (s % 1 === 0 || s < 1)) ?? 10 * p);
  const out = [0];
  while (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}
