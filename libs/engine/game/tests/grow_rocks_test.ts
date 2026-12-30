/** Rocks, trees and bushes under a growing building: never in the way, gone for good; a seam of ore stays. */
import { assertEquals } from "@std/assert";
import { growCauses } from "../growing/land.ts";
import type { GrowAnswer } from "../growing/types.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed, WorldView } from "../types.ts";
import { readOldHousesText } from "./oldHouses.ts";
import { parseMapFiles } from "../../generator/map/conf.ts";
import { GameLand } from "../../generator/map/land.ts";
import { landConf } from "../../generator/map/lands/lands.ts";
import { newGrow } from "../growing/lookup.ts";

const rules = checkRules(JSON.parse(await readOldHousesText())).rules;
const WILD = [[-1, 0, "VoxRock", "vox_rockLarge"], [-2, 0, "VoxTree", "vox_tree_oak"], [-3, 0, "VoxRock", "vox_ore_stone"], [-1, 1, "VoxRock", "vox_rockLarge"], [-9, 0, "VoxRock", "vox_rockLarge"]] as const;
const view: WorldView = { near: (x, y, r) => WILD.filter(([a, b]) => Math.hypot(a - x, b - y) <= r).map(([x, y, sheet, label]) => ({ x, y, sheet, label })) };

function house(grown: number[]): GameState {
  const s = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 3, calm: true, placed: [], citizens: [], paths: {}, player: { x: -60, y: 0 }, nextId: 2 });
  s.placed.push({ id: 1, build: "grow_timber", x: 0, y: 0, r: 0, cells: grown.map((x) => ({ x, y: 0 })), age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(7, 0, 1), names: ["a"], grown: grown.map((x) => [x, 0, 0, 0, 0]), done: [] } } as Placed);
  return s;
}
const answer = (xs: number[], n: number): GrowAnswer => ({ ok: true, names: ["a"], grown: xs.map((x) => [x, 0, 0, 0, 0]), closed: [[-1, 1, 0, 0, 0]], steps: xs.slice(-n).map((x) => ({ cell: [x, 0, 0, 0, 0], unit: 0 })), unresolved: 0 });

Deno.test("a piece takes the ground of a rock and a tree: both are gone for good, the ore stays, so does what is beside", () => {
  const s = house([0]);
  s.hits["-1,0"] = 2;
  s.harvested["-2,0"] = 500; // cut already, and to come back
  s.placed[0].grow!.order = { units: [{ kind: "rooms", n: 1 }], got: [], paid: [[]], since: 9, asked: true };
  const r = reduce(s, { type: "grown", id: 1, answer: answer([0, -1, -2, -3], 3) }, rules, view);
  assertEquals(r.events.filter((e) => e.type === "growFailed" || e.type === "refused"), []);
  const cleared = { "-1,0": null, "-2,0": null, "-1,1": null };
  assertEquals([r.state.harvested, r.state.hits], [cleared, {}]);
  // the save keeps it, and the building gone does not bring it back
  const back = parse(serialize(r.state)).state!;
  assertEquals([back.harvested, back.placed[0].grow!.cleared], [cleared, true]);
  assertEquals(reduce(back, { type: "dismantle", id: 1 }, rules, view).state.harvested, cleared);
});

Deno.test("a save of before: what still lay under its buildings goes at the first step, once", () => {
  const s = parse(serialize(house([0, -1]))).state!, next = reduce(s, { type: "tick", dt: 0.25 }, rules, view).state;
  assertEquals([next.harvested, next.placed[0].grow!.cleared], [{ "-1,0": null }, true]);
});

Deno.test("on a real map no rock forbids a tile, and each cause is told apart", () => {
  const folder = (dir: string) => Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
  const land = new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") }, { earthworks: true });
  const s = house([0]), ground = land.view.growLand!(s);
  let rocks = 0;
  for (let x = -60; x < 60; x++) for (let y = -60; y < 60; y++) if (land.plantAt(x, y)?.sheet === "VoxRock") rocks++, assertEquals(ground.kept!(x, y), false);
  assertEquals(rocks > 0, true);
  s.paths["-2,2"] = "earth" as never;
  s.canals = { "-3,3": 0 };
  s.player = { ...s.player!, x: -3.5, y: -3.5 };
  s.placed.push({ ...s.placed[0], id: 9, build: "depot", grow: undefined, cells: [{ x: -4, y: 4 }] });
  const why = growCauses(s, rules, { water: (x, y) => x === -5 && y === 0, level: (x, y) => x === -6 && y === 0 ? 9 : 0, kept: (x, y) => x === -7 && y === 0 }, 1);
  assertEquals(["-2,2", "-3,3", "-4,-4", "-4,4", "-5,0", "-6,0", "-7,0", "-1,0"].map((k) => why.get(k)), [["path"], ["canal"], ["player"], ["building"], ["water"], ["steep"], ["village"], undefined]);
});
