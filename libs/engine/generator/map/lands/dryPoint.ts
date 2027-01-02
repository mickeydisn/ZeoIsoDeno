/**
 * A place of the story never lies under water: the nearest dry ground around a point of the map. Pure.
 * Used once per game by the page (the rules do not know the ground), which keeps the moved places in the save.
 */
import { generateRegion } from "../generate.ts";
import type { MapConf } from "../types.ts";

/** Tiles between two rings, and the farthest one looked at. */
const RING = 8, FAR = 240;

/** Whether the ground is dry on the 5 tiles round (x, y): neither sea nor river. */
export function dryAt(conf: MapConf, x: number, y: number): boolean {
  const r = generateRegion(conf, { x: x - 2, y: y - 2, size: 3, step: 2 });
  return r.fields.fLvl.every((lvl, i) => Math.floor(lvl) >= conf.world.waterLvl && r.peakType[i] !== 1);
}

/** The point itself when dry, else the first dry one on wider and wider rings; the point when there is none. */
export function dryPoint(at: { x: number; y: number }, dry: (x: number, y: number) => boolean): { x: number; y: number } {
  if (dry(at.x, at.y)) return at;
  for (let d = RING; d <= FAR; d += RING) {
    const n = Math.ceil((2 * Math.PI * d) / RING);
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n, x = Math.round(at.x + Math.cos(a) * d), y = Math.round(at.y + Math.sin(a) * d);
      if (dry(x, y)) return { x, y };
    }
  }
  return at;
}
