/**
 * The butterflies: by day in spring and summer, when it does not rain, a few of them flutter over the grass, from one
 * place to the next around their own tile. The hand draws two wings that open and close.
 */
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import { LANDS } from "@iso-engine/asset/isoLife/land/ground.ts";
import { chance, CROSS, type Fly } from "./fireflies.ts";
import { LAND_SIDE, type LandSquare, type SceneLand } from "../ground/land.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { inSight } from "../light/cover.ts";
import type { Tops } from "../light/tops.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

const GRASS = LANDS.indexOf("grass");
/** Of the tiles of grass, the part that has one. */
const FEW = 0.014;
const NEAR = 0.5;
const WINGS: [string, string][] = [["#fff7e0", "#d9c9a0"], ["#ffc93c", "#d98f1f"], ["#8fc7ff", "#4d86d6"], ["#ff9a6b", "#c9552f"]];

/** The butterflies of a square of land. Pure. */
export function wingsOf(s: Pick<LandSquare, "cx" | "cy" | "levels" | "kinds">): Fly[] {
  const out: Fly[] = [];
  for (let i = 0; i < LAND_SIDE; i++) {
    for (let j = 0; j < LAND_SIDE; j++) {
      const at = i * LAND_SIDE + j, x = s.cx * LAND_SIDE + i, y = s.cy * LAND_SIDE + j;
      if (s.kinds[at] === GRASS && chance(x, y, 11) < FEW) out.push({ x: x + 0.5, y: y + 0.5, z: s.levels[at], h: chance(x, y, 12) });
    }
  }
  return out;
}

/** How many of them are out: 0 none, 1 all. */
export function wingsOut({ night, season, rain, snow, fog }: SceneMood): number {
  if ((season ?? 1) > 1 || rain || snow || fog) return 0;
  return Math.max(0, 1 - night * 4);
}

export class Butterflies {
  private known = new WeakMap<LandSquare, Fly[]>();

  constructor(private land: SceneLand) {}

  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number, pixel: boolean, tops: Tops | null = null): void {
    const out = wingsOut(mood), { zoom } = screen, t = now / 1000 % 5000;
    if (!out || screen.sight < NEAR) return;
    const { from, to } = screen.squares(LAND_SIDE);
    ctx.save();
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        const s = this.land.square(cx, cy);
        if (!s || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        let all = this.known.get(s);
        if (!all) this.known.set(s, all = wingsOf(s));
        for (const { x, y, z, h } of all) {
          if (h > out) continue;
          // slow rounds, small jumps on them
          const a = h * 60, u = Math.sin(t * 0.37 + a) + 0.35 * Math.sin(t * 1.7 + a * 3), v = Math.cos(t * 0.29 + a * 2) + 0.35 * Math.cos(t * 1.3 + a);
          const Z = z + 1.9 + 0.7 * Math.sin(t * 2.3 + a) + 0.3 * Math.sin(t * 7 + a), [px, py] = screen.at(x + u, y + v, Z);
          if (!inSight(tops, x + u, y + v, Z) || px < -9 || py < -9 || px > screen.w + 9 || py > screen.h + 9) continue;
          const open = Math.abs(Math.sin(t * 9 + a)), color = WINGS[Math.floor(h * 397) % WINGS.length];
          if (pixel) this.dots(ctx, Math.round(px), Math.round(py), zoom < CROSS ? 0 : open, color);
          else this.wings(ctx, px, py, zoom, open, color);
        }
      }
    }
    ctx.restore();
  }

  private dots(ctx: Ctx, x: number, y: number, open: number, [light, dark]: [string, string]): void {
    ctx.fillStyle = light;
    if (open > 0.45) ctx.fillRect(x - 1, y - 1, 1, 1), ctx.fillRect(x + 1, y - 1, 1, 1);
    else ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, 1, 1);
  }

  private wings(ctx: Ctx, x: number, y: number, zoom: number, open: number, [light, dark]: [string, string]): void {
    const wide = (0.6 + 2.9 * open) * zoom;
    for (const side of [-1, 1]) {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(x + side * wide * 0.55, y + 1.1 * zoom, wide * 0.55, 1.5 * zoom, side * 0.5, 0, 7);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.ellipse(x + side * wide * 0.65, y - 0.9 * zoom, wide * 0.7, 2 * zoom, -side * 0.5, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#4a3526";
    ctx.fillRect(x - 0.35 * zoom, y - 1.6 * zoom, 0.7 * zoom, 3.6 * zoom);
  }
}
