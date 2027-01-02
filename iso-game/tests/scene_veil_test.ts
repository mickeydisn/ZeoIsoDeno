/** The plants in front of what must stay in sight are half transparent, the others are not. */
import { assertEquals } from "@std/assert";
import type { SceneSprite } from "@iso-game/protocol/scene.ts";
import { Veil, VEILED } from "@iso-game/render/scene/light/veil.ts";

const hut = (more: Partial<SceneSprite> = {}): SceneSprite => ({ kind: "sprite", id: "hut", label: "bld_hut", x: 10, y: 10, w: 2, h: 2, dir: "NE", clear: true, ...more });

Deno.test("trees in front of a building are veiled; behind it, beside it or far in front they are not", () => {
  const v = new Veil();
  v.begin([hut()], []);
  assertEquals([[9, 9], [8, 8], [9, 10], [12, 12], [10, 10], [4, 4], [6, 12], [12, 6]].map(([x, y]) => v.alpha(x, y)), [VEILED, VEILED, VEILED, 1, 1, 1, 1, 1]);
});

Deno.test("the tiles follow what changes: a building gone, the one in hand", () => {
  const v = new Veil();
  v.begin([hut()], []);
  v.begin([hut({ x: 20, y: 20 })], []);
  assertEquals([v.alpha(9, 9), v.alpha(19, 19)], [1, VEILED]);
  v.begin([], [{ x: 0, y: 0, w: 1, h: 1 }]);
  assertEquals([v.alpha(19, 19), v.alpha(-1, -1)], [1, VEILED]);
});
