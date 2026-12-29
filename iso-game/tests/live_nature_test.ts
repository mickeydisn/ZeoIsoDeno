/** The fireflies, the mist of the morning and the wet ground: when they come, when they go. */
import { assert, assertEquals } from "@std/assert";
import { soaked } from "../render/scene/effects/effects.ts";
import { lookAt, mistAt } from "../render/scene/effects/look.ts";
import { fliesOf, fliesOut, shine } from "../render/scene/fireflies.ts";
import { LAND_SIDE } from "../render/scene/land.ts";

const mood = (more = {}) => ({ kind: "mood" as const, night: 0, lights: [], ...more });

Deno.test("the mist is there at dawn, gone by day, and thinner under the rain", () => {
  assertEquals([mistAt(0), mistAt(6.5), mistAt(13), mistAt(22)], [0, 1, 0, 0]);
  const at = (hour: number, more = {}) => lookAt(mood({ hour, ...more }), "normal").mist;
  assert(at(6.5) > 0.5 && at(13) === 0);
  assert(at(6.5, { rain: 1 }) < at(6.5) / 2);
  assert(at(13, { fog: 1 }) > 0.3, "a foggy day has it at any hour");
});

Deno.test("the ground gets wet in a while, stays wet as long as it rains, and dries slowly", () => {
  let wet = 0;
  for (let i = 0; i < 40; i++) wet = soaked(wet, 1, 1);
  assertEquals(wet, 1);
  assert(soaked(1, 0, 10) > 0.7 && soaked(1, 0, 1000) === 0);
  assert(soaked(0, 0.3, 1000) < soaked(0, 1, 1000), "a small rain wets less");
});

Deno.test("the fireflies live by the trees and the water, on the warm dry nights", () => {
  const n = LAND_SIDE * LAND_SIDE, bare = { cx: 1, cy: -2, levels: new Float32Array(n).fill(3), kinds: new Uint8Array(n), things: [] };
  assertEquals(fliesOf(bare), []);
  const things = Array.from({ length: LAND_SIDE }, (_, i) => ({ key: "tree_oak_1_NE", x: LAND_SIDE + i, y: -2 * LAND_SIDE + 5, z: 3, up: 0 }));
  const flies = fliesOf({ ...bare, things });
  assert(flies.length > 0 && flies.length < LAND_SIDE * 2);
  assertEquals(flies, fliesOf({ ...bare, things }), "the same each time");
  for (const f of flies) assert(f.x >= LAND_SIDE && f.x <= 2 * LAND_SIDE && Math.abs(f.y - (-2 * LAND_SIDE + 5.5)) <= 1.5 && f.z === 3);
  assertEquals([fliesOut(mood({ night: 1, season: 1 })), fliesOut(mood({ night: 1, season: 3 })), fliesOut(mood({ night: 1, season: 1, rain: 0.4 })), fliesOut(mood({ season: 1 }))], [1, 0, 0, 0]);
  for (let t = 0; t < 60; t++) assert(shine(0.37, t) >= 0 && shine(0.37, t) <= 1);
});
