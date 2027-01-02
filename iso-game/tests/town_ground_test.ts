import { assertEquals, assertNotEquals } from "@std/assert";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { PAVINGS, townGround } from "@iso-game/page/townGround.ts";

const tile = (x: number, keys: string[], walk?: boolean): LayoutTile => ({ x, y: 0, items: keys.map((key) => ({ key, up: 0, ox: 0, oy: 0 })), solid: null, ...(walk ? { walk } : {}) });

Deno.test("town ground: a path takes its paving's colour, a bare court the quarter's, buildings and gardens their own", () => {
  const [path, court, house, garden] = townGround([
    tile(0, ["3d-home4_ground_inside_0_0_NE"], true),
    tile(1, [], true),
    tile(2, ["3d-home4_town_wall_0_0_NE"]),
    tile(3, ["3d-home4_garden_inside_0_0_NE"], true),
    tile(4, ["3d-home4_ground_inside_0_0_NE"], true),
  ]);
  assertEquals([path, court, house, garden].map((t) => t.ground), ["path", "path", "building", "garden"]);
  const n = PAVINGS.home4_ground, paving = [n >> 16 & 255, n >> 8 & 255, n & 255];
  assertEquals([path.color, court.color], [paving, paving]);
  assertNotEquals(house.color, garden.color);
});

/** A quarter from a drawing: "#" paving of this age, "g" a plant, "." nothing. */
const plan = (rows: string[], age: number): LayoutTile[] =>
  rows.flatMap((row, y) => [...row].flatMap((c, x) => c === "." ? [] : [{ ...tile(x, [c === "#" ? `3d-home${age}_ground_inside_0_0_NE` : `3d-home${age}_plants_0_0_NE`], c === "#"), y }]));
const painted = (rows: string[], age: number) => new Map(townGround(plan(rows, age)).map((t) => [`${t.x},${t.y}`, t]));

Deno.test("town ground: what the quarter closes round is filled, small ones paved, large ones gardens, and never a taken tile", () => {
  const rows = ["########", "#.##...#", "####...#", "########", "##.#####"];
  const at = painted(rows, 4);
  assertEquals([at.get("1,1")?.ground, at.get("5,1")?.ground, at.get("2,4")?.ground], ["path", "path", "path"], "one tile, paving all round, a notch");
  assertEquals(at.get("8,0"), undefined, "not outside");
  assertEquals(townGround(plan(rows, 4), (x, y) => x === 1 && y === 1).some((t) => t.x === 1 && t.y === 1), false);
  assertEquals(painted(["#ggg#", "g...g", "g...g", "#ggg#"], 4).get("2,1")?.ground, "garden");
});

Deno.test("town ground: a plant alone at the edge stays meadow; a village is painted only where it closes round", () => {
  const at = painted(["###", "###", ".g."], 4);
  assertEquals([at.has("1,1"), at.has("1,2")], [true, false]);
  const village = painted(["#####", "#####", "##.##", "#####", "#####"], 2);
  assertEquals([village.has("0,0"), village.has("2,0"), village.get("2,2")?.soft, village.get("1,1")?.soft], [false, false, true, true]);
});
