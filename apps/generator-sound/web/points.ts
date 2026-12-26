/** The points of a slow curve, 0 to 1: one at the start of each section, one at the end. Pure. */

/** The point under the finger, and its new value (steps of 1/20). */
export function pointAt(x: number, y: number, width: number, height: number, count: number): { i: number; v: number } {
  const i = Math.round(Math.min(1, Math.max(0, x / width)) * (count - 1));
  return { i, v: Math.round((1 - Math.min(1, Math.max(0, y / height))) * 20) / 20 };
}

/** A curve with another number of sections, its last value kept. */
export const fitCurve = (l: readonly number[], sections: number): number[] => Array.from({ length: sections + 1 }, (_, i) => l[Math.min(i, l.length - 1)] ?? 0);
