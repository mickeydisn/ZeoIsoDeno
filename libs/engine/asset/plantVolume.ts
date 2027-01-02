/**
 * The volume of what grows and lies on the land (trees, bushes, rocks...), for the shadows of the sun
 * (iso-game/render/scene/light/lightFaces.ts): over each small part of its tile, from which height to which height it is
 * solid. Taken from the models the sheets are drawn from; written by iso-game/tools/plantVolumes.ts. Pure.
 */
import type { Vec3 } from "./voxelEnv/types.ts";

/** Parts of a tile across, and steps of a unit of height (3 levels of the land). */
export const VOLUME_PARTS = 8, UP_STEPS = 16;
/** Samples across a part, and how many must be covered; fewer for a plant that is only thin stalks. */
const FINE = 3, ENOUGH = 3, THIN = 1;

/** Four numbers a column: its part of the tile from the middle (i, j), then where it starts and ends, in UP_STEPS. */
export type Volume = readonly number[];
export type Volumes = Record<string, Volume>;

/** Of flat convex faces: x, y in tiles from the middle of the tile, z in units, as the NE picture shows them. */
export function volumeOf(faces: readonly (readonly Vec3[])[]): Volume {
  const k = VOLUME_PARTS * FINE, found = new Map<string, [number, number]>();
  for (const f of faces) {
    for (let t = 1; t + 1 < f.length; t++) {
      const [a, b, c] = [f[0], f[t], f[t + 1]].map(([x, y, z]) => [x * k, y * k, z]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) {
        for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
          const px = x + .5, py = y + .5;
          const i = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, j = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, l = 1 - i - j;
          if (i < -1e-9 || j < -1e-9 || l < -1e-9) continue;
          const z = Math.max(0, i * a[2] + j * b[2] + l * c[2]), key = `${x},${y}`, known = found.get(key);
          if (known) known[0] = Math.min(known[0], z), known[1] = Math.max(known[1], z);
          else found.set(key, [z, z]);
        }
      }
    }
  }
  const parts = new Map<string, { i: number; j: number; n: number; low: number; top: number }>();
  for (const [key, [low, top]] of found) {
    const [i, j] = key.split(",").map((v) => Math.floor(Number(v) / FINE)), at = `${i},${j}`, p = parts.get(at);
    if (p) p.n++, p.low += low, p.top += top;
    else parts.set(at, { i, j, n: 1, low, top });
  }
  const all = [...parts.values()], solid = all.filter((p) => p.n >= ENOUGH);
  // the mean of its samples: a facet's point would make a step of its own
  return (solid.length > 2 ? solid : all.filter((p) => p.n >= THIN)).sort((a, b) => a.j - b.j || a.i - b.i)
    .flatMap(({ i, j, n, low, top }) => [i, j, Math.round(low / n * UP_STEPS), Math.round(top / n * UP_STEPS)]);
}

/** The columns seen with `turns` quarter turns (as voxelEnv/render.ts), in groups of `by` parts a side: x, y in tiles, then the start and the end in units. */
export function columnsOf(volume: Volume, turns: number, by = 1): Float32Array {
  const out = new Map<string, [number, number, number, number, number]>();
  for (let k = 0; k < volume.length; k += 4) {
    let x = volume[k] + .5, y = volume[k + 1] + .5;
    for (let t = 0; t < (turns & 3); t++) [x, y] = [-y, x];
    const i = Math.floor(x / by), j = Math.floor(y / by), low = volume[k + 2] / UP_STEPS, top = volume[k + 3] / UP_STEPS, key = `${i},${j}`, known = out.get(key);
    if (known) known[2] = Math.min(known[2], low), known[3] = Math.max(known[3], top), known[4]++;
    else out.set(key, [(i + .5) * by / VOLUME_PARTS, (j + .5) * by / VOLUME_PARTS, low, top, 1]);
  }
  return Float32Array.from([...out.values()].filter((c) => c[4] * 3 >= by * by).flatMap((c) => c.slice(0, 4)));
}

/** Under the site's root: gzip of the JSON of `Volumes`, by the name of the picture without its direction. */
export const VOLUMES_PATH = "img/plant-volumes.bin";
