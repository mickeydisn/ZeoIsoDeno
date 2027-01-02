/** Placing or moving a building destroys the rocks, trees and bushes under it; a seam stays; water, slope and paths as before. */
import { assertEquals } from "@std/assert";
import { rocksUnder, siteRefused } from "../land/clearing.ts";
import { freeSpot } from "../sites/freeSpot.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import { supplyAround } from "../goods/supply.ts";
import type { Action, GameState, WorldView } from "../types.ts";
import { parseMapFiles } from "../../generator/map/conf.ts";
import { GameLand } from "../../generator/map/land.ts";
import { landConf } from "../../generator/map/lands/lands.ts";
import { R } from "./hameau.ts";

const WILD: Record<string, [string, string]> = { "0,0": ["VoxRock", "vox_rockLarge"], "1,0": ["VoxTree", "vox_tree_oak"], "0,1": ["VoxTree", "vox_bush"], "1,1": ["VoxRock", "vox_ore_stone"], "2,0": ["VoxRock", "vox_rockLarge"] };
const view: WorldView = {
  near: (x, y, r) => Object.entries(WILD).map(([k, [sheet, label]]) => ({ x: +k.split(",")[0], y: +k.split(",")[1], sheet, label })).filter((p) => Math.hypot(p.x - x, p.y - y) <= r),
  blocked: (cells) => cells.some((c) => c.x === 20) ? "water_here" : cells.some((c) => ["0,0", "2,0"].includes(`${c.x},${c.y}`)) ? "plant_in_way" : null,
};
const square = (x: number, y: number) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: x + a, y: y + b }));
const play = (s: GameState, a: Action) => {
  const r = reduce(s, a, R, view), no = r.events.find((e) => e.type === "refused");
  return { s: r.state, no: no?.type === "refused" ? no.reason : undefined };
};
function game(): GameState {
  const s = newGame(R);
  Object.assign(s, { player: null, placed: [], paths: {}, citizens: [], harvested: {}, hits: { "0,0": 1 } });
  s.inventory = { ...s.inventory, size: 400, slots: R.items.map((i) => ({ id: i.id, n: 200 })) };
  return s;
}
const house = R.builds.find((b) => b.houses && b.age === 1 && !b.grows && !b.near && !b.needWater)!.id;
const place = (x: number, y: number): Action => ({ type: "place", build: house, x, y, r: 0, cells: square(x, y) });
const gone = { "0,0": null, "1,0": null, "0,1": null };

Deno.test("a building is placed on a rock, a tree and a bush: gone for good, nothing given, the seam and the neighbours stay", () => {
  const before = game(), { s, no } = play(before, place(0, 0));
  assertEquals([no, s.placed.length, s.harvested, s.hits], [undefined, 1, gone, {}]);
  assertEquals([before.harvested, rocksUnder(before, view, square(0, 0)), rocksUnder(s, view, square(0, 0))], [{}, 1, 0]);
  const count = (g: GameState, id: string) => g.inventory.slots.reduce((n, x) => n + (x.id === id ? x.n : 0), 0);
  const cost = R.builds.find((b) => b.id === house)!.cost;
  for (const id of ["wood", "stone"]) assertEquals(count(before, id) - count(s, id), cost.find((c) => c.id === id)?.n ?? 0);
  const back = parse(serialize(s)).state!;
  assertEquals([back.harvested, play(back, { type: "dismantle", id: back.placed[0].id }).s.harvested], [gone, gone]);
});

Deno.test("water still refuses and destroys nothing; the place beside is not needed for a rock", () => {
  const r = play(game(), place(19, 0));
  assertEquals([r.no, r.s.harvested], ["water_here", {}]);
  assertEquals([siteRefused(view, [{ x: 0, y: 0 }]), siteRefused(view, [{ x: 20, y: 0 }]), siteRefused(undefined, [])], [null, "water_here", null]);
  assertEquals(freeSpot(game(), R, place(-1, 0) as Extract<Action, { type: "place" }>, view)?.cells?.length, 4);
});

Deno.test("a post does not count the plants it stands on, but it does count the seam", () => {
  const s = game(), rules = { ...R, harvest: [{ sheet: "VoxRock", gives: { id: "stone", n: 4 }, hits: 1, regrow: null }] } as unknown as typeof R;
  const ex = { item: "stone", perMin: 1, need: 1, radius: 5 }, mid = { x: 1, y: 1 };
  assertEquals([supplyAround(s, rules, view, ex, mid), supplyAround(s, rules, view, ex, mid, square(0, 0))], [3, 2]);
});

Deno.test("on a real map: a rock refuses a path, not a building", () => {
  const folder = (dir: string) => Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
  const land = new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") }, { earthworks: true });
  let rocks = 0;
  for (let x = -60; x < 60; x++) {
    for (let y = -60; y < 60; y++) {
      if (land.blocked([{ x, y }]) !== "plant_in_way") continue;
      rocks++;
      assertEquals(siteRefused(land.view, [{ x, y }]), null);
    }
  }
  assertEquals(rocks > 0, true);
});
