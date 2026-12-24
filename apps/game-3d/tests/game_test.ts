/**
 * The game's pure parts in the 3D page: aiming maths, plant names, and the session (clock, save, new game),
 * run on the real rules file with a fake store.
 *
 *   deno test -A apps/game-3d/tests/game_test.ts
 */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals, assertAlmostEquals } from "@std/assert";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { visibleObjectives } from "@iso-engine/game/objectives.ts";
import { groundPoint, inReach, segmentDistance } from "../../../libs/web/gameUi/aim.ts";
import { distanceFor } from "@iso-game/3d/topview.ts";
import { kindOf, plantName } from "../../../libs/web/gameUi/names.ts";
import { GameSession, saveKey, type Store } from "../../../libs/web/gameUi/session.ts";

const text = await readGameText();
const { rules, problems } = checkRules(JSON.parse(text));

function fakeStore(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

Deno.test("rules file with the screen's texts: 0 problem, nothing lost", () => {
  assertEquals(problems, []);
  assertEquals(checkRules(JSON.parse(formatRules(rules))).rules, rules);
  for (const code of ["ui_bag", "ui_gain", "ui_new_game", "plant_tree", "act_wood", "ui_too_far"]) assert(code in rules.texts, code);
});

Deno.test("aim: the ray meets flat and sloping ground; a ray going up meets nothing", () => {
  const flat = groundPoint({ x: 0, y: 10, z: 10 }, { x: 0, y: -1, z: -1 }, () => 0)!;
  assertAlmostEquals(flat.x, 0);
  assertAlmostEquals(flat.z, 0);
  // a hill of height 2 at z < 5: the point is on it, at its real height
  const hill = (_x: number, z: number) => (z < 5 ? 2 : 0);
  const p = groundPoint({ x: 0, y: 10, z: 10 }, { x: 0, y: -1, z: -1 }, hill)!;
  assertAlmostEquals(p.y, hill(p.x, p.z), 0.02);
  assertEquals(groundPoint({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, () => 0), null);
  assertEquals(groundPoint({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, () => null), null);
});

Deno.test("aim: distance to a segment and reach", () => {
  assertEquals(segmentDistance(5, 5, 0, 0, 10, 0), 5);
  assertEquals(segmentDistance(-3, 4, 0, 0, 10, 0), 5);
  assertEquals(segmentDistance(1, 1, 2, 2, 2, 2), Math.SQRT2);
  assert(inReach({ x: 0, y: 0 }, { x: 2, y: 1 }, 2.2)); // 2.24 <= 2.7
  assert(!inReach({ x: 0, y: 0 }, { x: 2, y: 2 }, 2.2)); // 2.83 > 2.7
  assert(inReach(null, { x: 99, y: 99 }, 2.2)); // place unknown: not checked
});

Deno.test("names: kinds and French names of the map's labels", () => {
  assertEquals(kindOf("VoxTree", "vox_tree_pineTallB"), "pine");
  assertEquals(kindOf("VoxTree", "vox_tree_bushRound"), "bush");
  assertEquals(kindOf("VoxTree", "vox_tree_oak"), "tree");
  assertEquals(kindOf("VoxRock", "vox_stone_smallC"), "pebble");
  assertEquals(kindOf("VoxRock", "vox_rockLarge"), "rock");
  assertEquals(kindOf("VoxFlower", "vox_grass_large"), "grass");
  assertEquals(plantName(rules, "VoxTree", "vox_tree_oak"), "Arbre");
  assertEquals(plantName(rules, "VoxRock", "vox_rockLarge"), "Rocher");
});

Deno.test("session: harvest, clock, craft, save, reload, new game", () => {
  const store = fakeStore();
  const s = new GameSession(rules, "mondeA", store, undefined, { start: { x: 0, y: 0 } });
  const seen: string[] = [];
  s.onEvents = (events) => events.forEach((e) => seen.push(e.type));
  // a tree: 3 gestures give 3 wood, the plant is then taken
  for (let i = 0; i < 3; i++) {
    s.update(1); // the clock moves between two gestures
    s.dispatch({ type: "harvest", x: 1, y: 1, sheet: "VoxTree", label: "vox_tree_oak" });
  }
  assertEquals(count(s.state.inventory, "wood"), 3);
  assert("1,1" in s.state.harvested);
  assert(seen.includes("gesture") && seen.includes("gain"));
  assertEquals(visibleObjectives(s.state, rules)[0].have, 3);
  // too far: refused, with the rules' own text
  const far = s.dispatch({ type: "harvest", x: 30, y: 30, sheet: "VoxTree", label: "vox_tree_oak" });
  assertEquals(far[0].type, "refused");
  // a hand craft: rope from fibres
  s.dispatch({ type: "harvest", x: 2, y: 1, sheet: "VoxFlower", label: "vox_grass" });
  s.update(1);
  s.dispatch({ type: "harvest", x: 1, y: 2, sheet: "VoxFlower", label: "vox_grass" });
  s.update(1);
  s.dispatch({ type: "harvest", x: -2, y: 1, sheet: "VoxFlower", label: "vox_grass" });
  s.update(1);
  s.dispatch({ type: "harvest", x: 1, y: -2, sheet: "VoxFlower", label: "vox_grass" });
  assert(count(s.state.inventory, "fiber") >= 3, String(count(s.state.inventory, "fiber")));
  s.dispatch({ type: "craft", recipe: "rope" });
  assertEquals(s.state.queue.length, 1);
  s.update(3.5);
  assertEquals(count(s.state.inventory, "rope"), 1);
  // the save is written soon after a change, and a new session finds it
  s.update(2);
  assert(store.data.has(saveKey("mondeA")));
  const again = new GameSession(rules, "mondeA", store);
  assertEquals(again.state.inventory, s.state.inventory);
  assertEquals(again.state.harvested, s.state.harvested);
  // another world does not take this save
  assertEquals(new GameSession(rules, "mondeB", store).state.inventory.slots, []);
  // a broken save is ignored
  store.setItem(saveKey("mondeC"), "{pas du json");
  const broken = new GameSession(rules, "mondeC", store);
  assertEquals(broken.state.inventory.slots, []);
  assert(broken.loadProblem !== "");
  // a new game erases it
  s.restart();
  assertEquals(s.state.inventory.slots, []);
  assertEquals(new GameSession(rules, "mondeA", store).state.inventory.slots, []);
});

Deno.test("session: moves are sent now and then, not every frame", () => {
  const s = new GameSession(rules, "m", fakeStore());
  let moves = 0;
  s.onEvents = () => {};
  const base = s.dispatch.bind(s);
  s.dispatch = (a) => (a.type === "move" && moves++, base(a));
  for (let i = 0; i < 60; i++) s.move(i * 0.01, 0, 1 / 60); // one second, 0.6 tile
  assert(moves <= 11 && moves >= 5, String(moves));
  s.move(0.59, 0, 1); // no new place: no new move
  assertEquals(moves <= 12, true);
});

Deno.test("top view: the distance gives the tiles seen in height (64 px a tile: 11 tiles at 720 p)", () => {
  const d = distanceFor(720 / 64);
  // the picture's height at the focus, along the ground, is 2 d tan(fov/2) / sin(pitch)
  const seen = (2 * d * Math.tan((25 / 2) * Math.PI / 180)) / Math.sin(60 * Math.PI / 180);
  assertAlmostEquals(seen, 11.25, 1e-6);
  assert(distanceFor(720 / 24) > 2 * distanceFor(720 / 64)); // zoomed out: much farther
});
