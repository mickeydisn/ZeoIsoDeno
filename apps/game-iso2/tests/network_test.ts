/** The living network of game-iso2: what a state gives to draw. */
import { quayRoom } from "../web/js/play/network/movers.ts";
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { SceneGround, SceneSprite } from "../../../iso-game/protocol/scene.ts";
import { levelAt as workerStyle } from "../web/js/play/network/geo.ts";
import { Gliders, type Pose } from "../web/js/play/network/motion.ts";
import type { Ground } from "../web/js/play/network/geo.ts";
import { deckLevel, deckLift, earthSides, kindOf, type Land, pathThings, rampsOf } from "../web/js/play/network/paths.ts";
import { BeltGoods, beltThings } from "../web/js/play/network/belts.ts";
import { carPose, carsOf, railLevel, wagonFor } from "../web/js/play/network/trains.ts";
import { NetworkScene, TRAIN_PICTURES } from "../web/js/play/network/network.ts";
import type { GameState, PathTile } from "../../../libs/engine/game/types.ts";
import type { Train } from "../../../libs/engine/game/trainTypes.ts";
import { rules } from "../../../libs/engine/game/tests/helpers.ts";

const flat: Land = { level: () => 0 };
const state = (paths: Record<string, PathTile>, more: Partial<GameState> = {}): GameState =>
  ({ paths, bridges: {}, placed: [], time: 0, seed: 1, age: 7, world: { id: "w", arrival: { x: 0, y: 0 } }, citizens: [], ...more }) as unknown as GameState;
const line = (kind: PathTile, n: number, y = 0, from = 0): Record<string, PathTile> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${from + i},${y}`, kind]));
const labels = (things: { id: string }[]) => Object.fromEntries((things as SceneGround[]).map((t) => [t.id, `${t.label} ${t.dir}`]));

Deno.test("a rail going up one level gets its two ramp halves on the lower land", () => {
  const land: Land = { level: (x) => x >= 4 ? 1 : 0 }, paths = line("rail", 7);
  assertEquals([...rampsOf(paths, land)], [["3,0", { up: 0, half: 1 }], ["2,0", { up: 0, half: 0 }]]);
  const got = labels(pathThings(state(paths), land));
  assertEquals([got["net:2,0"], got["net:3,0"], got["net:4,0"]], ["path_rail_ramp_low NE", "path_rail_ramp_high NE", "path_rail_5 NE"]);
  // the height of the rail: flat, then half a level a tile, the same as the pictures
  const tiles = Array.from({ length: 7 }, (_, x) => `${x},0`), at = (s: number) => railLevel(tiles, s, rampsOf(paths, land), land);
  assertEquals([at(1), at(1.5), at(2), at(3), at(3.4999), at(4)].map((v) => Math.round(v * 100) / 100), [0, 0, 0.25, 0.75, 1, 1]);
  // downhill for a train that comes the other way, the same rail
  assertEquals(Math.round(railLevel([...tiles].reverse(), 4, rampsOf(paths, land), land) * 100) / 100, 0.25);
});

Deno.test("streets, crossings, steps, bridges and the sides of the graded land", () => {
  const square = { ...line("stone", 3, 0), ...line("stone", 3, 1) };
  const street = pathThings(state(square), flat) as SceneGround[];
  assertEquals(street.filter((t) => t.label === "path_stone_fill").length, 6);
  assert(street.some((t) => t.label === "path_pavement" && t.dir === "SE") && street.some((t) => t.label === "path_pavement" && t.dir === "SW"));

  const cross = { ...line("rail", 3), "1,1": "earth", "1,-1": "earth" } as Record<string, PathTile>;
  const got = labels(pathThings(state(cross), flat));
  assertEquals([got["net:1,0"], got["net:1,1"]], ["rail_crossing NE", "path_earth_8 NE"]);

  const hill: Land = { level: (x) => x >= 2 ? 1 : 0 };
  const stepped = pathThings(state(line("earth", 4)), hill) as SceneGround[];
  // one level: the lower tile is a way up (climbs_test.ts)
  assertEquals(stepped.filter((t) => t.label !== "path_earth_5" && t.label !== "path_earth_4" && t.label !== "path_earth_1").map((t) => [t.label, t.x, t.dir]), [["path_earth_climb", 1, "NE"]]);
  // a save laid before the grading: two levels at once still have their stairs, three are a cliff
  const drop = (levels: number): string[] => (pathThings(state(line("earth", 4)), { level: (x) => x >= 2 ? levels : 0 }) as SceneGround[]).flatMap((t) => t.label?.includes("_step") ? [t.label] : []);
  assertEquals([drop(2), drop(3)], [["path_earth_step2"], []]);

  // before iron, a long bridge or a high rail bridge is a stone viaduct, a short one a beam bridge
  const over = (kind: PathTile, tiles: number, depth: number): string => {
    const water = Object.fromEntries(Array.from({ length: tiles }, (_, i) => [`${i + 1},0`, true as const]));
    return labels(pathThings(state(line(kind, tiles + 2), { bridges: water, age: 4 }), { level: (x) => x >= 1 && x <= tiles ? -depth : 0 }))["net:2,0"];
  };
  assertEquals([over("rail", 3, 1), over("rail", 4, 1), over("rail", 3, 2)], ["bridge_wood_rail_up1 NE", "bridge_viaduct_rail_up1 NE", "bridge_viaduct_rail_up2 NE"]);
  assertEquals([over(true, 3, 0), over(true, 5, 0)], ["bridge_wood_mid NE", "bridge_viaduct_mid NE"]);

  const river: Land = { level: (x) => x === 1 ? -1 : 0 };
  assertEquals(labels(pathThings(state(line("rail", 3), { bridges: { "1,0": true }, age: 4 }), river))["net:1,0"], "bridge_wood_rail_up1 NE");

  const dug = earthSides(new Map([["1,0", { from: 1, to: 0 }]]), { level: (x, y) => x === 1 && y === 0 ? 0 : 1 });
  assertEquals(dug.map((t) => `${t.label} ${t.x},${t.y} ${t.dir}`), ["ground_cut_grass 2,0 SW", "ground_cut_grass 1,1 SE", "ground_cut_grass 0,0 NE", "ground_cut_grass 1,-1 NW"]);
});

Deno.test("a motion is sent once, and again when it ends or its picture changes", () => {
  const gliders = new Gliders(() => flat);
  const run = (t0: number) => (ahead: number): Pose => ({ x: t0 + ahead * 2, y: 0, z: 0, label: t0 + ahead * 2 < 1.1 ? "a" : "b", dir: "NE" });
  const first = gliders.sprite("t", 0, run(0));
  assert(first.move && first.move.ms >= 200 && Math.abs(first.move.x - first.move.ms / 500) < 0.01);
  assertStrictEquals(gliders.sprite("t", 100, run(0.2)), first);
  // near the change: the motion stops where the picture changes
  const last = gliders.sprite("u", 0, run(1));
  assertEquals([last.label, last.move!.x < 1.1], ["a", true]);
  // lifted things: the lift is what is left over the ground the worker finds
  const up = gliders.sprite("v", 0, () => ({ x: 0.5, y: 0, z: 1, label: "c", dir: "NE" }));
  assertEquals([up.move, up.lift], [undefined, 1 - workerStyle(flat, 0.5, 0)]);
});

Deno.test("a car leans on the ramp, turns to 16 headings and carries its load", () => {
  const land: Land = { level: (x) => x >= 7 ? 1 : 0 }, tiles = Array.from({ length: 14 }, (_, x) => `${x},0`);
  const ramps = rampsOf(line("rail", 14), land);
  const train = { id: 1, wagons: 1, tiles, at: 7, speed: 1, cargo: [{ id: "stone", n: 20 }] } as unknown as Train;
  assertEquals(carsOf(train).map((c) => c.car), ["locomotive", "tender", "wagon"]);
  const up = carPose(train, 0, 7, ramps, land);
  assertEquals([up.label, up.dir, Math.abs(up.z - 0.7) < 0.01], ["veh_locomotive_up", "NE", true]);
  const flatCar = carPose(train, 2, 7, ramps, land);
  assertEquals([flatCar.label, flatCar.over?.[0].label], ["veh_wagon", "load_wagon_stone_3"]);
  const down = carPose({ ...train, tiles: [...tiles].reverse() }, 0, 8, ramps, land);
  assertEquals([down.label, down.dir], ["veh_locomotive_down", "SW"]);
  assertEquals([wagonFor({ id: "plank", n: 3 }).load, wagonFor({ id: "fuel", n: 3 }).car], ["load_wagon_log_wood_1", "wagon_tank"]);
  // on a bend the picture between two directions
  const bend = ["0,0", "1,0", "2,0", "2,1", "2,2", "2,3", "2,4"];
  const turning = carPose({ ...train, tiles: bend, cargo: [] }, 0, 3, new Map(), flat);
  assert(turning.label === "veh_locomotive_half" || turning.dir === "N", `${turning.label} ${turning.dir}`);
});

Deno.test("belts: their pieces, the goods with their speed, still when jammed", () => {
  const tiles = ["0,0", "1,0", "2,0", "2,1"];
  const s = state(Object.fromEntries(tiles.map((k) => [k, "belt" as PathTile])), { belts: [{ tiles, acc: 0, line: [["wood", 1], ["wood", 0.75]] }] });
  assertEquals(beltThings(s, flat).map((t) => `${(t as SceneGround).label} ${t.dir}`), ["belt_straight_0 NE", "belt_straight_0 NE", "belt_left_0 NW", "belt_straight_0 NW"]);
  const goods = new BeltGoods(), first = goods.update(s, 0)!;
  assertEquals([first.labels, BeltGoods.count(first), first.at[0], first.at[1], Math.round(first.at[3] * 100) / 100, first.at[4]], [["good_wood"], 2, 1, 0.5, 2, 0]);
  assertEquals(goods.update(s, 100), null);
  assertEquals(goods.update(s, 500)!.at[3], 0);
  assertEquals(goods.update(s, 1000), null);
});

Deno.test("the whole network: the ways sent once, the trains as motions", () => {
  const paths = line("rail", 12);
  const train = { id: 1, wagons: 0, tiles: Object.keys(paths), at: 5, clear: 11, speed: 2, cargo: [] } as unknown as Train;
  const s = state(paths, { rail: { stations: [{ id: 1, name: "Gare", x: 8, y: 0 }], trains: [train] } });
  const net = new NetworkScene(flat), first = net.update(s, rules, 1000), second = net.update(s, rules, 1016);
  assertEquals(first.groups["net:paths"].length, 12);
  assert(!("net:paths" in second.groups) && !("net:lines" in second.groups));
  assert(first.groups["net:lines"].some((t) => (t as SceneSprite).label === "station"));
  const moving = first.groups["net:moving"] as SceneSprite[];
  assertEquals(moving.map((m) => m.label), ["veh_locomotive", "veh_tender", "fx_smoke"]);
  assertStrictEquals(second.groups["net:moving"][0], moving[0]);
});

Deno.test("the ramps and the earth of the state are followed; a bridge deck meets its banks", () => {
  const paths = line("rail", 6);
  const stored = rampsOf(paths, flat, { "1,0": "lNE", "2,0": "hNE", "9,9": "lSW" });
  assertEquals([...stored], [["1,0", { up: 0, half: 0 }], ["2,0", { up: 0, half: 1 }]]);
  // a hollow of 2 under the two middle tiles, bridged: the deck stays at the level of the banks
  const hollow: Land = { level: (x) => x === 2 || x === 3 ? -2 : 0 };
  const s = state(paths, { bridges: { "2,0": true, "3,0": true }, age: 4 });
  assertEquals([deckLevel(s, hollow, 2, 0), deckLevel(s, hollow, 3, 0)], [0, 0]);
  assertEquals(labels(pathThings(s, hollow))["net:2,0"], "bridge_viaduct_rail_up2 NE"); // two levels up: a viaduct
  const net = new NetworkScene(flat), frame = net.update(state(paths, { earth: { "0,1": 1 } }), rules, 0);
  assert((frame.groups["net:paths"] as SceneGround[]).some((t) => t.label === "ground_fill"));
});

Deno.test("who stands on a road bridge walks on its planks; a rail bridge is flush; the banks lift nothing", () => {
  const hollow: Ground = { level: (x) => x === 2 || x === 3 ? -2 : 0 };
  const s = state(line("earth", 6), { bridges: { "2,0": true, "3,0": true } });
  assertEquals([0, 1, 2, 3, 5].map((x) => deckLift(s, hollow, x, 0)), [0, 0, 2.4, 2.4, 0]);
  assert(deckLift(s, hollow, 1.5, 0) > 1 && deckLift(s, hollow, 1.5, 0) < 1.4);
  assertEquals(deckLift(state(line("rail", 6), { bridges: s.bridges }), hollow, 2, 0), 2);
});

Deno.test("the pictures asked before the trains come are all in the sheets", async () => {
  const known = new Set<string>(), folder = new URL("../../../iso-config/asset-manager/", import.meta.url);
  for await (const f of Deno.readDir(folder)) {
    if (f.name.startsWith("life_")) for (const i of JSON.parse(await Deno.readTextFile(new URL(f.name, folder))).images) known.add(i.label);
  }
  assertEquals(TRAIN_PICTURES.filter((l) => !known.has(l)), []);
});

Deno.test("a square of earth is painted whole without pavement; over two levels it keeps its pieces and steps", () => {
  const square = { "0,0": "earth", "1,0": "earth", "0,1": "earth", "1,1": "earth" } as Record<string, PathTile>;
  const of = (level: (x: number) => number) => (pathThings(state(square), { level }) as SceneGround[]).map((t) => t.label);
  assertEquals(of(() => 0), Array(4).fill("path_earth_fill"));
  assertEquals(of((x) => x).filter((l) => /fill|pavement/.test(l!)), []);
});

Deno.test("a path saved as `true` is planks", () => {
  assertEquals([kindOf(true), kindOf("stone")], ["planks", "stone"]);
  assertEquals(labels(pathThings(state({ "0,0": true, "1,0": true }), flat))["net:0,0"], "path_planks_1 NE");
});

Deno.test("a boat keeps off the quay by half its length, a boat of the fishers too", () => {
  const way = [{ x: 0, y: 0 }, { x: 20, y: 0 }];
  assertEquals(quayRoom("cargo", way), 2 / 20);
  assertEquals(quayRoom("barque_peche", way), 0.5 / 20);
  assertEquals(quayRoom("cargo", [{ x: 0, y: 0 }, { x: 4, y: 0 }]), 0.25);
});

Deno.test("at speed x4 a motion covers four times the way in the same real time, and a pause keeps it", () => {
  const gliders = new Gliders(() => flat), run = (from: number) => (s: number) => ({ x: from + s, y: 0, z: 0, label: "c", dir: "NE" as const });
  const pace = (m: { x: number; ms: number }, from: number) => (m.x - from) / m.ms * 1000;
  assert(Math.abs(pace(gliders.sprite("t", 0, run(0)).move!, 0) - 1) < 0.02);
  gliders.pace(4);
  const fast = gliders.sprite("t", 0, run(0));
  assert(Math.abs(pace(fast.move!, 0) - 4) < 0.1 && fast.move!.ms > 200, JSON.stringify(fast.move));
  gliders.pace(0);
  assertStrictEquals(gliders.sprite("t", 0, run(0)), fast);
});
