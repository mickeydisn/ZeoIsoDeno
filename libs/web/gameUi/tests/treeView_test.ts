import { assert, assertEquals } from "@std/assert";
import { clampView, frameAge, nextLevel, zoomAt } from "../research/window/treeView.ts";

const port = { w: 800, h: 600 };

Deno.test("a tree smaller than the viewport is centred, a larger one never leaves an empty side", () => {
  assertEquals(clampView({ x: 99, y: -99, z: 1 }, { w: 400, h: 200 }, port), { x: 200, y: 200, z: 1 });
  const big = { w: 2000, h: 1500 };
  assertEquals(clampView({ x: 500, y: 500, z: 1 }, big, port), { x: 8, y: 8, z: 1 });
  assertEquals(clampView({ x: -9999, y: -9999, z: 1 }, big, port), { x: 800 - 8 - 2000, y: 600 - 8 - 1500, z: 1 });
});

Deno.test("the zoom goes by steps and keeps the point under the pointer", () => {
  assertEquals([nextLevel(0.85, 1), nextLevel(0.9, -1), nextLevel(0.85, -1), nextLevel(1.45, 1), nextLevel(0.9, 1, 1.5)], [1, 0.85, undefined, undefined, 1.2749999999999999]);
  const v = zoomAt({ x: -100, y: -50, z: 1 }, 1.25, 300, 200);
  assertEquals([(300 - v.x) / v.z, (200 - v.y) / v.z], [400, 250]);
});

Deno.test("an age fills the view, never too small to read; too wide, it is centred on the node chosen", () => {
  const tree = { w: 3000, h: 700 };
  const whole = frameAge({ x: 1000, w: 660, h: 660 }, tree, port);
  assert(Math.abs(whole.z - 584 / 660) < 1e-9);
  assert(Math.abs(whole.x + (1000 + 330) * whole.z - 400) < 1e-9);
  const wide = frameAge({ x: 1000, w: 1600, h: 400 }, tree, port, 1, { x: 2000, w: 138 });
  assertEquals(wide.z, 0.85);
  assert(wide.x + 2069 * wide.z > 0 && wide.x + 2069 * wide.z < 800);
});
