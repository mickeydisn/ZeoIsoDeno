/**
 * The fireflies: on the warm nights without rain, a few green points that wander by the trees and the water, light up
 * and go out. Each keeps its place on the land, told by chance from its tile alone.
 */
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import { WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { LAND_SIDE, type LandSquare, type SceneLand } from "../ground/land.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { partInSight } from "../light/cover.ts";
import type { Tops } from "../light/tops.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
/** Where one lives (tiles, level), and its own number, 0 to 1. */
export interface Fly {
  x: number;
  y: number;
  z: number;
  h: number;
}

/** Of the tiles by a tree or by the water, the part that has one. */
const FEW = 0.22;
/** Under this zoom they would be dust. */
const NEAR = 0.35;
/** Its light goes behind what stands a part at a time: how wide it is for that, tiles. */
const WIDE = 0.35;
/** How dark it must be. */
const DARK = 0.45;

/** Px of the buffer for one at zoom 1 under which a cross of three px would be as large as a door. */
export const CROSS = 0.45;

/** A number of a tile, always the same, 0 to 1; `k`: which one. */
export const chance = (x: number, y: number, k: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
};

/** The fireflies of a square of land. Pure. */
export function fliesOf(s: Pick<LandSquare, "cx" | "cy" | "levels" | "kinds" | "things">): Fly[] {
  const by = new Set<number>(), x0 = s.cx * LAND_SIDE, y0 = s.cy * LAND_SIDE, out: Fly[] = [];
  const near = (i: number, j: number) => {
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + u >= 0 && j + v >= 0 && i + u < LAND_SIDE && j + v < LAND_SIDE) by.add((i + u) * LAND_SIDE + j + v);
  };
  for (const t of s.things) if (/tree|bush/.test(t.key)) near(Math.floor(t.x) - x0, Math.floor(t.y) - y0);
  for (let i = 0; i < LAND_SIDE; i++) for (let j = 0; j < LAND_SIDE; j++) if (s.kinds[i * LAND_SIDE + j] === WATER) near(i, j);
  for (const at of by) {
    const i = Math.floor(at / LAND_SIDE), j = at % LAND_SIDE, x = x0 + i, y = y0 + j;
    // on the bank, not over the open water
    if (s.kinds[at] !== WATER && chance(x, y, 1) < FEW) out.push({ x: x + chance(x, y, 2), y: y + chance(x, y, 3), z: s.levels[at], h: chance(x, y, 4) });
  }
  return out;
}

/** How many of them are out: 0 none, 1 all. Winter and autumn have none, nor the rain. */
export function fliesOut({ night, season, rain, snow, fog }: SceneMood): number {
  if ((season ?? 1) > 1 || rain || snow || fog) return 0;
  return Math.min(1, Math.max(0, (night - DARK) / 0.35)) * (season === 0 ? 0.5 : 1);
}

/** How bright it is at `t` seconds, 0 to 1: it lights up for a while, then rests. */
export const shine = (h: number, t: number): number => Math.max(0, Math.sin(t * (0.7 + h * 0.6) + h * 40)) ** 1.5;

export class Fireflies {
  private known = new WeakMap<LandSquare, Fly[]>();
  private halo: OffscreenCanvas | null = null;

  constructor(private land: SceneLand) {}

  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number, pixel: boolean, tops: Tops | null = null): void {
    const out = fliesOut(mood), { zoom } = screen, t = now / 1000 % 5000;
    if (!out || screen.sight < NEAR) return;
    const { from, to } = screen.squares(LAND_SIDE);
    ctx.save();
    if (!pixel) ctx.globalCompositeOperation = "lighter";
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        const s = this.land.square(cx, cy);
        if (!s || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        let flies = this.known.get(s);
        if (!flies) this.known.set(s, flies = fliesOf(s));
        for (const { x, y, z, h } of flies) {
          let light = shine(h, t);
          if (light < 0.05 || h > out) continue;
          const a = h * 50, X = x + 0.8 * Math.sin(t * 0.31 + a), Y = y + 0.8 * Math.cos(t * 0.23 + a * 2), Z = z + 2.4 + 1.2 * Math.sin(t * 0.5 + a * 3), [px, py] = screen.at(X, Y, Z);
          if (px < -20 || py < -20 || px > screen.w + 20 || py > screen.h + 20) continue;
          light *= partInSight(tops, X, Y, Z, WIDE);
          if (light < 0.05) continue;
          if (pixel) this.dot(ctx, Math.round(px), Math.round(py), light, zoom);
          else this.glow(ctx, px, py, zoom, light);
        }
      }
    }
    ctx.restore();
  }

  /** One px, and near enough a cross around it at its brightest. */
  private dot(ctx: Ctx, x: number, y: number, light: number, zoom: number): void {
    if (light > 0.4 && zoom >= CROSS) {
      ctx.fillStyle = "#a8c84a";
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
    ctx.fillStyle = light > 0.35 ? "#f4ffa0" : "#a8c84a";
    ctx.fillRect(x, y, 1, 1);
  }

  private glow(ctx: Ctx, x: number, y: number, zoom: number, light: number): void {
    const r = 19 * zoom * (0.7 + 0.3 * light), core = Math.max(0.8, 1.6 * zoom);
    ctx.globalAlpha = light * 0.75;
    ctx.drawImage(this.halo ??= halo(), x - r, y - r, 2 * r, 2 * r);
    ctx.globalAlpha = light;
    ctx.fillStyle = "#eaff8c";
    ctx.beginPath();
    ctx.arc(x, y, core, 0, 7);
    ctx.fill();
  }
}

function halo(): OffscreenCanvas {
  const s = new OffscreenCanvas(48, 48), c = s.getContext("2d")!, g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, "rgba(200,255,90,.9)");
  g.addColorStop(0.25, "rgba(150,220,60,.35)");
  g.addColorStop(1, "rgba(110,190,40,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
  return s;
}
