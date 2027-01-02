/** What hides the snow and the fireflies: a wall or a hill in front, never one behind; what falls stops on the roof. */
import { assert, assertEquals } from "@std/assert";
import { falls } from "../render/scene/life/weather.ts";
import { fall } from "../render/scene/life/falling.ts";
import { inSight, landing, partInSight } from "../render/scene/light/cover.ts";
import type { Tops } from "../render/scene/light/tops.ts";
import { SceneScreen } from "../render/scene/camera/screen.ts";

/** 32 x 32 tiles at level 10, a block 8 levels high on the tile (12, 12). */
function town(): Tops {
  const side = 32, parts = 4, n = side * parts, heights = new Float32Array(n * n * 2), feet = new Float32Array(n * n);
  for (let j = 48; j < 52; j++) for (let i = 48; i < 52; i++) heights[(j * n + i) * 2] = 8, heights[(j * n + i) * 2 + 1] = 1, feet[j * n + i] = -4;
  return { x: 0, y: 0, side, base: 10, highest: 18, n, heights, feet, levels: new Float32Array(side * side), turn: 0, fresh: new Uint8Array(16) };
}

Deno.test("a wall hides what is behind it and under its top, not what is before, over or beside it", () => {
  const t = town();
  assertEquals([inSight(t, 13.5, 13.5, 11), inSight(t, 11.5, 11.5, 11), inSight(t, 13.5, 13.5, 19), inSight(t, 16.5, 10.5, 11)], [false, true, true, true]);
  const edge = partInSight(t, 13.5, 12.4, 11, 0.6);
  assert(edge > 0 && edge < 1, "at the edge a part of its light is seen");
  assertEquals([landing(t, 12.5, 12.5), landing(t, 3.5, 3.5), landing(t, 99, 0)], [18, 10, null]);
  t.levels = new Float32Array(32 * 32).fill(6, 0, 32 * 8);
  assert(!inSight(t, 8.5, 8.5, 11), "a hill hides too");
  assert(inSight(null, 8.5, 8.5, 11));
});

Deno.test("the snow keeps its place on the land as the view goes, and from far it is smaller, not thicker", () => {
  const f = { many: 100, most: 900, high: 200, speed: [0.03, 0.06] as [number, number], rest: 500 }, land = { level: () => 10 } as never;
  const at = (x: number, zoom: number) => {
    const screen = new SceneScreen({ x, y: 0, z: 10, zoom }, 1200, 800, 1), out = new Map<string, [number, number]>();
    fall(f, screen, land, null, 5000, 1, () => 0, (px, py, h, _, __, i) => out.set(`${h} ${i}`, [(px - screen.ox) / zoom, (py - screen.oy) / zoom]));
    return out;
  };
  const a = at(300, 1), b = at(302, 1), both = [...a].filter(([k]) => b.has(k));
  assert(both.length > 100);
  for (const [k, [x, y]] of both) assert(Math.hypot(x - b.get(k)![0], y - b.get(k)![1]) < 1e-6);
  assert(at(300, 0.25).size < 900 * 1.3, "about `most` on the screen");
  assertEquals([{ snow: 1 }, { season: 0 }, { season: 1 }, {}].map((m) => falls({ kind: "mood", night: 0, lights: [], ...m })), [true, true, false, false]);
});
