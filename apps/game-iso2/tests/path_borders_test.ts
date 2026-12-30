/** The border of the wide roads: which quarter shows what (network/borders.ts). */
import { assert, assertEquals } from "jsr:@std/assert@1";
import type { SceneGround } from "../../../iso-game/protocol/scene.ts";
import type { GameState, PathTile } from "../../../libs/engine/game/types.ts";
import { borderImages } from "../../../libs/engine/asset/isoLife/ways/pathBorders.ts";
import { climbRimImages } from "../../../libs/engine/asset/isoLife/ways/climbs.ts";
import { type Land, pathThings } from "../web/js/play/network/paths.ts";

const flat: Land = { level: () => 0 };
/** Every tile of the rectangles [x, y, w, h]. */
const road = (rects: number[][], kind: PathTile = true): Record<string, PathTile> =>
  Object.fromEntries(rects.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [`${x + i % w},${y + Math.floor(i / w)}`, kind])));
const drawn = (paths: Record<string, PathTile>, land = flat) => pathThings({ paths, bridges: {}, placed: [] } as unknown as GameState, land) as SceneGround[];
/** The pieces of (x, y): "cut NE", "fill NE"... */
const at = (things: SceneGround[], x: number, y: number) => things.filter((t) => t.x === x && t.y === y).map((t) => `${t.label!.replace(/path_[a-z]+_(border_)?/, "")} ${t.dir}`);

Deno.test("borders: a rim along the sides, never inside the road, and the ends rounded", () => {
  const things = drawn(road([[0, 0, 4, 2]]));
  // quarters NE (between NE and NW), NW, SW, SE
  assertEquals(at(things, 1, 0), ["plain NE", "plain NW", "rim1 SW", "rim0 SE"]);
  assertEquals(at(things, 3, 0), ["rim0 NE", "plain NW", "rim1 SW", "round SE"]);
});

Deno.test("borders: a staircase is cut across and its notches filled, a lone turn is rounded inside and out", () => {
  const stairs = drawn(road([[0, 0, 2, 2], [1, 1, 2, 2], [2, 2, 2, 2], [3, 3, 2, 2]]));
  // the middle of the flight: straight across, on the road and in the notch
  assert(at(stairs, 3, 2).includes("cut SE"));
  assert(at(stairs, 4, 2).includes("notch_cut NW"));
  const turn = drawn(road([[0, 0, 6, 2], [4, 2, 2, 4]]));
  assert(at(turn, 5, 0).includes("round SE"));
  assertEquals(at(turn, 3, 2), ["notch_round SE"]);
});

Deno.test("borders: a way up keeps the rim on both sides", () => {
  const things = drawn(road([[0, 0, 6, 2]]), { level: (x) => x >= 3 ? 1 : 0 });
  assertEquals([at(things, 2, 0), at(things, 2, 1)], [["climb_fill NE", "climb_rim0 NE"], ["climb_fill NE", "climb_rim1 NE"]]);
});

Deno.test("borders: a narrow path goes in without a rim across, and is paved where the wide road runs through it", () => {
  const wide = road([[0, 0, 6, 2]]);
  const side = drawn({ ...road([[2, 2, 1, 3]], "earth"), ...wide });
  // no rim across it, the road's own stops at the rims of the path
  assertEquals(at(side, 2, 1), ["fill NE", "mouth1 NE", "mouth0 NW"]);
  assertEquals(at(side, 2, 2), ["10 NE"]);
  const through = drawn({ ...wide, ...road([[2, 0, 1, 2]], "earth") });
  assertEquals([at(through, 2, 0).length, through.some((t) => t.label!.startsWith("path_earth"))], [4, false]);
});

Deno.test("borders: every kind of road has them, a path one tile wide is as before", () => {
  for (const kind of ["earth", "gravel", "stone", "flagstone", "asphalt"] as const) {
    assert(at(drawn(road([[0, 0, 4, 2]], kind)), 3, 0).includes("round SE"), kind);
    assertEquals(at(drawn(road([[0, 0, 4, 1]], kind)), 1, 0), ["5 NE"]);
  }
});

Deno.test("borders: the angle where a straight edge meets a diagonal is softened on both sides of it", () => {
  const labels = drawn(road([[0, 0, 4, 2], [3, 1, 2, 2], [4, 2, 2, 2], [5, 3, 4, 2]])).map((t) => t.label!.replace("path_planks_border_", ""));
  for (const part of [/^rim[01]_soft$/, /^rim[01]_fill$/, /^wedge[01]$/, /^cut_[01]/, /^notch_cut_[01]/]) assert(labels.some((l) => part.test(l)), `${part}`);
});

Deno.test("borders: two kinds side by side meet with no rim across, each with its own", () => {
  const things = drawn({ ...road([[0, 0, 3, 2]], "stone"), ...road([[3, 0, 3, 2]], "gravel") });
  assertEquals([at(things, 2, 0), at(things, 3, 0)], [["plain NE", "plain NW", "rim1 SW", "rim0 SE"], ["plain NE", "plain NW", "rim1 SW", "rim0 SE"]]);
  assert(things.some((t) => t.x === 2 && t.label!.includes("stone")) && things.some((t) => t.x === 3 && t.label!.includes("gravel")));
});

Deno.test("borders: every piece is in the baked sheets", () => {
  const labels = (group: string) => (JSON.parse(Deno.readTextFileSync(new URL(`../../../iso-config/asset-manager/${group}.json`, import.meta.url))).images as { label: string }[]).map((i) => i.label);
  assertEquals(labels("life_path_borders"), borderImages().map((i) => i.label));
  assert(climbRimImages().every((i) => labels("life_ramps").includes(i.label)));
});
