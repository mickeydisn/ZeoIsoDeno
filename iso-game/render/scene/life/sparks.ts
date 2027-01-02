/**
 * The sparks: on a dry night, a few points of orange and red rise from the forges, the kitchens and the open fires,
 * drift with the gust and go out. Told from the time and the place of the fire alone.
 */
import type { SceneLight, SceneMood } from "@iso-game/protocol/scene.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { inSight } from "../light/cover.ts";
import type { Tops } from "../light/tops.ts";
import { chance } from "./fireflies.ts";
import { gustAt } from "./wind.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
/** Where sparks rise from (tiles, level). */
export interface Hearth {
  x: number;
  y: number;
  z: number;
}

/** Sparks of a fire at most at once, seconds one lives, px at zoom 1 it rises, and how near (zoom) and dark it must be. */
export const SPARKS = { most: 3, life: 1.5, rise: 34, zoom: 0.7, night: 0.45 };
const COLOURS = ["#ffc24a", "#ff8226", "#d93e1e"];

/** The sparks in the air at `t` seconds: how old (0..1) and which side it goes (-1..1). Pure. */
export function sparksOf(x: number, y: number, t: number): { age: number; side: number }[] {
  const i = Math.round(x * 2), j = Math.round(y * 2), own = chance(i, j, 9), out: { age: number; side: number }[] = [];
  for (let k = 0; k < SPARKS.most; k++) {
    const at = t / SPARKS.life + k / SPARKS.most + own, n = Math.floor(at);
    // now and then one is missing
    if (chance(i + n, j, k) > 0.25) out.push({ age: at - n, side: chance(i + n, j, k + 20) * 2 - 1 });
  }
  return out;
}

/** The fires told by their lights alone (a hearth in a quarter): the middle of the lights of each, not where flames are drawn already. */
export function hearthsOf(lights: readonly SceneLight[], flames: readonly Hearth[], level: (x: number, y: number) => number): Hearth[] {
  const fires = new Map<number, { x: number; y: number; n: number }>();
  for (const { x, y, fire } of lights) {
    if (fire === undefined) continue;
    const f = fires.get(fire) ?? { x: 0, y: 0, n: 0 };
    fires.set(fire, { x: f.x + x, y: f.y + y, n: f.n + 1 });
  }
  return [...fires.values()].flatMap((f) => {
    const x = f.x / f.n, y = f.y / f.n;
    return flames.some((o) => Math.abs(o.x - x) < 0.6 && Math.abs(o.y - y) < 0.6) ? [] : [{ x, y, z: level(Math.floor(x), Math.floor(y)) + 0.5 }];
  });
}

/** Are there any in this sky? */
export const sparksFly = ({ night, rain }: SceneMood): boolean => night > SPARKS.night && !rain;

export function drawSparks(ctx: Ctx, screen: SceneScreen, mood: SceneMood, hearths: readonly Hearth[], now: number, wind: number, pixel: boolean, tops: Tops | null): void {
  if (!hearths.length || !sparksFly(mood) || screen.sight < SPARKS.zoom) return;
  const t = now / 1000 % 5000, { zoom } = screen, size = pixel ? 1 : Math.max(1, Math.round(zoom));
  for (const { x, y, z } of hearths) {
    const [sx, sy] = screen.at(x, y, z), push = wind * gustAt(x, y, t);
    for (const { age, side } of sparksOf(x, y, t)) {
      const up = SPARKS.rise * age * (0.8 + 0.2 * Math.abs(side));
      if (!inSight(tops, x, y, z + up / LEVEL_PX)) continue;
      const across = side * 7 * Math.sqrt(age) + Math.sin(age * 9 + side * 20) * 1.5 + (2 * wind + 14 * push) * age;
      ctx.fillStyle = COLOURS[Math.min(COLOURS.length - 1, Math.floor(age * COLOURS.length))];
      ctx.fillRect(Math.round(sx + across * zoom), Math.round(sy - up * zoom), size, size);
    }
  }
}
