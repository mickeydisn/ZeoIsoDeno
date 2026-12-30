/** Scales of the charts. Pure. */
export const linear = (from: number, to: number, a: number, b: number) => (v: number): number => a + (to > from ? (v - from) / (to - from) : 0) * (b - a);

/** Round steps from 0 to at least `max`; the last one is the top of the axis. */
export function ticks(max: number, count = 4): number[] {
  const top = max > 0 ? max : 1, raw = top / count, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw - power / 1e6)!;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) => Math.round(i * step * 1000) / 1000);
}

/** The index of the value of `xs` (rising) closest to `x`. */
export function nearest(xs: number[], x: number): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
  return best;
}
