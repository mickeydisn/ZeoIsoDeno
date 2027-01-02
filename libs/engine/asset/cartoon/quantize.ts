/**
 * A flat drawing brought down to 256 colours at most (so it is stored as a palette PNG). The widest colours
 * are kept as they are and the rare ones (the soft edges) take the nearest: the same flat colour stays the same
 * in every picture of a sheet. In place, deterministic, pure.
 */
import type { Raster } from "../../raster/raster.ts";

type Rgba = [number, number, number, number];

const keyOf = (d: Uint8ClampedArray, i: number): number => d[i] * 0x1000000 + d[i + 1] * 0x10000 + d[i + 2] * 0x100 + d[i + 3];
const rgbaOf = (k: number): Rgba => [Math.floor(k / 0x1000000), (k >>> 16) & 255, (k >>> 8) & 255, k & 255];

/** For each colour (the widest first) the one it is painted with, or null if more than 256 would stay. */
function merged(colors: number[], near: number): Map<number, Rgba> | null {
  const leaders: Rgba[] = [], to = new Map<number, Rgba>();
  for (const key of colors) {
    const c = rgbaOf(key);
    let best: Rgba | undefined, score = Infinity;
    for (const l of leaders) {
      if (l[3] !== c[3]) continue;
      const far = Math.max(Math.abs(l[0] - c[0]), Math.abs(l[1] - c[1]), Math.abs(l[2] - c[2]));
      if (far <= near && far < score) best = l, score = far;
    }
    if (!best) {
      if (leaders.length === 256) return null;
      leaders.push(best = c);
    }
    to.set(key, best);
  }
  return to;
}

export function quantize(image: Raster): Raster {
  const d = image.data, count = new Map<number, number>();
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.round(d[i + 3] / 85) * 85;
    d[i + 3] = a;
    for (let k = 0; k < 3; k++) d[i + k] = a ? Math.min(255, Math.round(d[i + k] / 6) * 6) : 0;
    count.set(keyOf(d, i), (count.get(keyOf(d, i)) ?? 0) + 1);
  }
  if (count.size <= 256) return image;
  const colors = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a - b);
  let to = null;
  for (let near = 6; !(to = merged(colors, near)); near += 6);
  for (let i = 0; i < d.length; i += 4) d.set(to.get(keyOf(d, i))!, i);
  return image;
}
