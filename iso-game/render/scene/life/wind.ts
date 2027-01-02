/** The gust of the shaders (shaders/finalHead.ts), for what is drawn by hand: smoke and sparks. Pure. */
import { GRAINS, grains } from "../effects/shaders/common.ts";

let table: Float32Array | null = null;

/** noise() of the shaders. */
export function noiseAt(x: number, y: number): number {
  const t = table ??= grains(), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a: number, b: number) => t[(b & (GRAINS - 1)) * GRAINS + (a & (GRAINS - 1))];
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
  return top + (low - top) * v;
}

/** gustAt() of the shaders: 0 to 1, at a place of the land (tiles), `t` seconds. */
export function gustAt(x: number, y: number, t: number): number {
  const s = Math.min(1, Math.max(0, (noiseAt(x * 0.32 - t * 0.42, y * 0.2 + 7) - 0.45) / 0.35));
  return s * s * (3 - 2 * s);
}

/**
 * Px at zoom 1 the smoke is pushed aside at `up` of its height (0 its foot, 1 its top). `wind`: as the trees', 0 it goes
 * straight up; `still`: no gust (reduced motion), it only leans.
 */
export function smokeLean(x: number, y: number, up: number, t: number, wind: number, still = false): number {
  const moved = still ? 0.3 : gustAt(x, y, t), wave = still ? 0 : 1.5 * Math.sin(t * 1.7 - up * 4 + x);
  return wind * Math.max(0, up) ** 1.5 * (4 + 9 * moved + wave);
}
