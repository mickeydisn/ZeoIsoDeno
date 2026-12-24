/** A neighbour village through all its states, without a browser: nobody, the four ranks, the road, the cart. */
import { assert, assertEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { VILLAGE_STEPS } from "@iso-engine/game/settlers.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { villagesAsTowns, VillageView } from "../web/villageView.ts";
import { onRoad, roadToward, WALK_SECONDS } from "@iso-engine/game/roadTrips.ts";
import { tileKey } from "@iso-engine/game/graph.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("village view: each rank is drawn, with the group and the carts on the road", () => {
  for (const age of [2, 5, 9]) {
    const s = newGame(rules, { start: { x: 0, y: 0 } });
    s.age = age;
    const view = new VillageView(() => 0, new THREE.MeshBasicMaterial());
    view.update(s, rules, 0);
    assertEquals(villagesAsTowns(s, rules).length, 0);
    let now = 0;
    for (const people of VILLAGE_STEPS) {
      s.neighbours = Object.fromEntries(rules.neighbours!.map((v) => [v.id, { trust: 0, trades: 0, nextAt: 0, people, sentAt: s.time, gift: s.time + 20 }]));
      for (let i = 0; i < 4; i++) view.update(s, rules, now += 20);
      s.time += 5; // the group and both carts are on the road
      view.update(s, rules, now += 1);
      assertEquals(villagesAsTowns(s, rules).length, rules.neighbours!.filter((v) => v.age <= 9).length);
    }
    assert(view.covered.size > 0);
  }
});

Deno.test("village road: the group walks with its cart, then the cart of the goods comes", () => {
  const s = newGame(rules, { start: { x: 0, y: 0 } });
  s.age = 2;
  s.neighbours = { [rules.neighbours![0].id]: { trust: 0, trades: 0, nextAt: 0, people: 5, sentAt: 100, gift: 400 } };
  const at = (time: number) => onRoad({ ...s, time }, rules).map((w) => w.kind);
  assert(at(105).includes("walker") && at(105).includes("cart"));
  assertEquals(at(100 + WALK_SECONDS), []);
  assertEquals(at(390), ["cart"]);
});

Deno.test("village road: the group follows the path, to a town of the player too", () => {
  const s = newGame(rules, { start: { x: 0, y: 0 } });
  for (let x = 0; x <= 8; x++) s.paths[tileKey(x, 0)] = "gravel";
  for (let y = 1; y <= 8; y++) s.paths[tileKey(8, y)] = "gravel";
  const road = roadToward(s, { x: 8, y: 200 });
  assert(road.some((p) => p.x === 8 && p.y === 8));
  assert(road.some((p) => p.x === 4 && p.y === 0));
  s.towns = [{ id: 1, name: "A", biome: "forest", x: 8, y: 200, level: 1, stock: [], grows: [], acc: 0, sentAt: 0 }];
  assert(onRoad({ ...s, time: 10 }, rules).some((w) => w.kind === "cart" && w.loaded));
});
