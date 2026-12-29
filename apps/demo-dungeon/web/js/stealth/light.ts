/** The light of the lamps of a mission by night, as a map over its ground: the rules and the picture read the same one. Pure. */
import { type Grid, levelAt } from "../walk.ts";
import type { Spot } from "../beasts/arena.ts";

/** Points of the map for one tile, and tiles a lamp reaches. */
export const FINE = 4, GLOW = 3.4;
export interface Light {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0 to 255, row by row. */
  data: Uint8Array<ArrayBuffer>;
}

/** Walls throw their shadow; the wall itself is lit. */
export function lightOf(g: Grid, lamps: readonly Spot[]): Light {
  const w = g.w * FINE, h = g.h * FINE, data = new Uint8Array(w * h);
  const blocks = (x: number, y: number) => {
    const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y;
    return cx >= 0 && cy >= 0 && cx < g.w && cy < g.h && g.solid[cy * g.w + cx] === 1;
  };
  for (const l of lamps) {
    const high = levelAt(g, l.x, l.y), x0 = Math.floor((l.x - GLOW - g.x) * FINE), y0 = Math.floor((l.y - GLOW - g.y) * FINE), side = 2 * GLOW * FINE + 1;
    for (let j = Math.max(0, y0); j < Math.min(h, y0 + side); j++) for (let i = Math.max(0, x0); i < Math.min(w, x0 + side); i++) {
      const x = g.x + (i + 0.5) / FINE, y = g.y + (j + 0.5) / FINE, d = Math.hypot(x - l.x, y - l.y);
      if (d > GLOW) continue;
      let dark = Math.abs(levelAt(g, x, y) - high) > 5;
      // (it starts out of its own post, and stops at the face of a wall)
      for (let s = 0.8; s < d - 0.6 && !dark; s += 0.2) dark = blocks(l.x + (x - l.x) * s / d, l.y + (y - l.y) * s / d);
      if (!dark) data[j * w + i] = Math.max(data[j * w + i], 255 * Math.min(1, 1.5 * (1 - (d / GLOW) ** 2)));
    }
  }
  return { x: g.x, y: g.y, w: g.w, h: g.h, data };
}
/** How lit a place is, 0 to 1. */
export function litAt(l: Light, x: number, y: number): number {
  const i = Math.floor((x - l.x) * FINE), j = Math.floor((y - l.y) * FINE);
  return i < 0 || j < 0 || i >= l.w * FINE || j >= l.h * FINE ? 0 : l.data[j * l.w * FINE + i] / 255;
}
