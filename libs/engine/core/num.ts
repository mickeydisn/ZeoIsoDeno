/** Number helpers for form values and stored configs. */

export interface NumRange {
  min: number;
  max: number;
  /** Round to an integer (otherwise to `decimals`, default 2). */
  integer?: boolean;
  decimals?: number;
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** `value` as a number clamped to `range`, or `fallback` if not a finite number. */
export function clampNum(value: unknown, range: NumRange, fallback: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(range.max, Math.max(range.min, n));
  if (range.integer) return Math.round(clamped);
  if (range.decimals === undefined) return round2(clamped);
  const f = 10 ** range.decimals;
  return Math.round(clamped * f) / f;
}

/**
 * Like clampNum for a number input being typed into: half-typed text
 * ("", "-", ".", "1.") keeps `fallback` instead of jumping to a clamped value.
 */
export function typedNum(value: string, range: NumRange, fallback: number): number {
  const text = value.trim();
  if (text === "" || text === "-" || text === "." || text === "-." || text.endsWith(".")) return fallback;
  return clampNum(text, range, fallback);
}

/** Linear interpolation between a and b, t in [0, 1]. */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** `v` rounded and clamped to [lo, hi] (a colour channel by default). */
export const clampByte = (v: number, lo = 0, hi = 255): number => Math.min(hi, Math.max(lo, Math.round(v)));
