/** The paths of the player beside a growing building: they open on its court, not on its walls. */
import { assert, assertEquals } from "@std/assert";
import { pathEndImages } from "../../../libs/engine/asset/isoLife/ways/pathEnds.ts";
import type { GrowCell } from "../../../libs/engine/game/growing/types.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { pathThings, spillThings } from "../web/js/play/network/paths.ts";

/** A building at (0, 0): "." court, "#" a wall, "," a bush; rows go up in y. */
function state(rows: string[], tiles: string[], level = 0): GameState {
  const grown: GrowCell[] = rows.flatMap((row, y) => [...row].map((c, x): GrowCell => [x, y, ".#,".indexOf(c), 0, 0]));
  const p = { id: 1, build: "b", x: 0, y: 0, r: 0, built: true, cells: grown.map(([x, y]) => ({ x, y })), grow: { seed: 1, level, names: ["YardIn", "HouseWall", "Prop"], grown, closed: [], done: [] } };
  return { placed: [p], paths: Object.fromEntries(tiles.map((k) => [k, "gravel"])), bridges: {}, age: 3 } as unknown as GameState;
}
const flat = { level: () => 0 };
const at = (s: GameState, k: string) => pathThings(s, flat).filter((t) => `${t.x},${t.y}` === k).map((t) => `${t.label} ${t.dir}`);
const spilt = (s: GameState) => spillThings(s, flat).map((t) => `${t.x},${t.y} ${t.label} ${t.dir}`);

Deno.test("a path that arrives at a court opens on it and spills on its first tile", () => {
  const s = state(["..", ".."], ["-1,0", "-2,0"]);
  assertEquals(at(s, "-1,0"), ["path_gravel_5 NE"]);
  assertEquals(spilt(s), ["0,0 path_gravel_spill SW"]);
});

Deno.test("a path that runs along a wall does not open on it, nothing is spilt; along a court it does", () => {
  const along = ["-1,-1", "0,-1", "1,-1", "2,-1"], wall = state(["##", ".."], along), court = state(["..", "##"], along);
  assertEquals([at(wall, "0,-1"), at(wall, "1,-1"), spilt(wall)], [["path_gravel_5 NE"], ["path_gravel_5 NE"], []]);
  // the sides NE, SW and the court at NW; no grass left between
  assertEquals(at(court, "0,-1"), ["path_gravel_7 NE", "path_gravel_edge NW"]);
  assertEquals(spilt(court), ["0,0 path_gravel_spill SE", "1,0 path_gravel_spill SE"]);
});

Deno.test("a path in a hollow of the building closes the grass beside a bush, and does not open on it", () => {
  assertEquals(at(state([",,", ".."], ["-1,-1", "0,-1", "1,-1"]), "0,-1"), ["path_gravel_5 NE", "path_gravel_edge NW"]);
});

Deno.test("a bend against a court keeps its full width", () => {
  const s = state(["."], ["-1,0", "-1,1", "-1,2"]);
  assertEquals(at(s, "-1,0"), ["path_gravel_corner NE"]);
  assertEquals(at(s, "-1,1"), ["path_gravel_10 NE"]);
});

Deno.test("a court one level up is climbed to, one level down has stairs, three levels apart is not joined; no spill there", () => {
  const way = (level: number) => state(["."], ["-1,0", "-2,0"], level);
  assertEquals(at(way(1), "-1,0"), ["path_gravel_climb NE"]);
  assertEquals(at(way(-1), "-1,0"), ["path_gravel_5 NE", "path_gravel_step NE"]);
  assert(at(way(-3), "-1,0").every((l) => !l.includes("step")));
  assertEquals([1, -1, -3].flatMap((z) => spilt(way(z))), []);
});

Deno.test("every piece of an end is in the baked sheet, in its order", () => {
  const conf = JSON.parse(Deno.readTextFileSync(new URL("../../../iso-config/asset-manager/life_path_ends.json", import.meta.url)));
  assertEquals(conf.images.map((i: { label: string }) => i.label), pathEndImages().map((i) => i.label));
});
