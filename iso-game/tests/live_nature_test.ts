/** The fireflies, the mist of the morning and the wet ground: when they come, when they go. */
import { assert, assertEquals } from "@std/assert";
import { soaked } from "../render/scene/effects/effects.ts";
import { lookAt, mistAt } from "../render/scene/effects/look.ts";
import { fliesOf, fliesOut, shine } from "../render/scene/life/fireflies.ts";
import { Flutter, stirred } from "../render/scene/life/flutter.ts";
import { wingsOf, wingsOut } from "../render/scene/life/butterflies.ts";
import { WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { LANDS } from "@iso-engine/asset/isoLife/land/ground.ts";
import { LAND_SIDE } from "../render/scene/ground/land.ts";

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

Deno.test("no firefly over the open water, only on its banks", () => {
  const n = LAND_SIDE * LAND_SIDE, kinds = new Uint8Array(n).fill(WATER), pond = { cx: 0, cy: 0, levels: new Float32Array(n), kinds, things: [] };
  assertEquals(fliesOf(pond), []);
  kinds.fill(0, 0, n / 2);
  const flies = fliesOf(pond);
  assert(flies.length > 0 && flies.every((f) => f.x < LAND_SIDE / 2));
});

Deno.test("the butterflies are few, over the grass, by day in the warm seasons", () => {
  const n = LAND_SIDE * LAND_SIDE, on = (kind: number) => Array.from({ length: 40 }, (_, cx) => wingsOf({ cx, cy: 3, levels: new Float32Array(n), kinds: new Uint8Array(n).fill(kind) })).flat();
  assertEquals(on(WATER), []);
  const some = on(LANDS.indexOf("grass"));
  assert(some.length > 0 && some.length < 40 * n * 0.03);
  assertEquals([wingsOut(mood({ season: 0 })), wingsOut(mood({ season: 3 })), wingsOut(mood({ season: 1, night: 1 })), wingsOut(mood({ season: 1, rain: 0.5 }))], [1, 0, 0, 0]);
  assert(lookAt(mood({ season: 0 }), "normal").flowers > lookAt(mood({ season: 2 }), "normal").flowers && lookAt(mood({ season: 3 }), "normal").flowers === 0);
});

Deno.test("under the steps: petals by day, fireflies at night, leaves in autumn, nothing in the cold or the rain", () => {
  assertEquals([mood({ season: 0 }), mood({ season: 1, night: 1 }), mood({ season: 2 }), mood({ season: 3 }), mood({ season: 0, rain: 0.5 })].map(stirred), [["petal", "wing"], ["firefly"], ["leaf"], [], []]);
});

Deno.test("something flies up now and then, only from the lawn, and rests after", () => {
  const walk = (grass: boolean, chance: number, jump = 0.2) => {
    const f = new Flutter(() => chance);
    for (let i = 0; i < 12; i++) f.step({ x: i * jump, y: 0, z: 0 }, mood({ season: 0 }), i * 30, () => grass);
    return f.bits.length;
  };
  const once = walk(true, 0.1);
  assert(once > 0 && once < 10, "one handful, then a rest");
  assertEquals([walk(false, 0.1), walk(true, 0.9), walk(true, 0.1, 5)], [0, 0, 0], "a road, no luck, carried");
});
