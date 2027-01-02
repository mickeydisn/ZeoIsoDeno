/**
 * What falls from the sky on the land: each flake or drop has its own tile, so it grows and shrinks with the zoom, stays
 * on the land as the view moves, goes behind what stands in front of it and stops where it lands.
 */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { LAND_SIDE, type SceneLand } from "../ground/land.ts";
import { inSight, landing } from "../light/cover.ts";
import type { Tops } from "../light/tops.ts";
import { chance } from "./fireflies.ts";

/** What falls: how high it starts and how fast it goes (px at zoom 1, a ms), slowest and fastest, and ms it stays where it landed. */
export interface Fall {
  /** In a square of land; from far fewer of them, about `most` on the screen. */
  many: number;
  most: number;
  high: number;
  speed: [slow: number, fast: number];
  rest: number;
}

/** One of them: where it is on the canvas, its own number (0 to 1), how much it is seen, and the part of its rest gone; 0: it falls. */
export type Drawn = (x: number, y: number, h: number, alpha: number, down: number, i: number) => void;

/** `sway`: px at zoom 1 it goes aside, by its height (px at zoom 1) and its own number. */
export function fall(f: Fall, screen: SceneScreen, land: SceneLand, tops: Tops | null, now: number, force: number, sway: (high: number, h: number) => number, draw: Drawn): void {
  const { zoom } = screen, up = f.high / LEVEL_PX, squares: [number, number][] = [];
  for (const [cx, cy] of screen.eachSquare(LAND_SIDE, 1)) if (screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, up + 4, 12)) squares.push([cx, cy]);
  // the squares the screen would hold, not all those looked at round it
  const held = screen.w * screen.h / (LAND_SIDE ** 2 * 2 * SX * SY * zoom * zoom), each = f.many * Math.min(1, force), share = Math.min(each, f.most / held), n = Math.ceil(share);
  for (const [cx, cy] of squares) {
    for (let i = 0; i < n; i++) {
      const h = chance(cx, cy, i * 4 + 101), long = f.high / (f.speed[0] + (f.speed[1] - f.speed[0]) * h), all = long + f.rest;
      const turns = now / all + chance(cx, cy, i * 4 + 102), turn = Math.floor(turns), ms = (turns - turn) * all, down = Math.max(0, ms - long) / f.rest;
      // another place each time
      const x = (cx + chance(cx + turn, cy, i * 4 + 103)) * LAND_SIDE, y = (cy + chance(cx, cy + turn, i * 4 + 104)) * LAND_SIDE;
      const high = down ? 0 : f.high * (1 - ms / long), px = screen.x(x, y) + sway(high, h) * zoom;
      if (px < -20 || px > screen.w + 20) continue;
      const ground = landing(tops, x, y) ?? land.level(Math.floor(x), Math.floor(y)), z = ground + high / LEVEL_PX, py = screen.y(x, y, z);
      if (py < -20 || py > screen.h + 20 || !inSight(tops, x, y, z)) continue;
      // it comes softly out of the sky, and so do those the zoom lets in
      draw(px, py, h, Math.min(1, ms / long * 7, share - i), down, i);
    }
  }
}
