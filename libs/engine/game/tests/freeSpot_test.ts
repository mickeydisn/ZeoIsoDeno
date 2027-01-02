import { assert, assertEquals } from "@std/assert";
import { freeSpot, type PlaceAction } from "../sites/freeSpot.ts";
import type { WorldView } from "../types.ts";
import { act, game, give, refused, rules } from "./helpers.ts";

const stocked = () => give(game(), { wood: 100, stone: 50, fiber: 50 });
const fire = (x: number, y: number): PlaceAction => ({ type: "place", build: "campfire", x, y, r: 0, cells: [{ x, y }] });

Deno.test("free spot: beside what is there, and the rules accept it at once", () => {
  const s = act(stocked(), { ...fire(1, 1), build: "slab" }).state;
  assertEquals(refused(act(s, fire(1, 1)).events)?.reason, "ground_taken");
  const at = freeSpot(s, rules, fire(1, 1))!;
  assertEquals(Math.hypot(at.x - 1, at.y - 1), 1);
  assertEquals(at.cells, [{ x: at.x, y: at.y }]);
  assertEquals(refused(act(s, at).events), undefined);
});

Deno.test("free spot: in a rocky wood, the nearest clear tile", () => {
  // every tile within 3 of the aimed one holds a rock, but one
  const view: WorldView = { blocked: (cells) => cells.some((c) => Math.hypot(c.x - 2, c.y - 2) < 3 && !(c.x === 4 && c.y === 2)) ? "water_here" : null };
  const at = freeSpot(stocked(), rules, fire(2, 2), view)!;
  assertEquals([at.x, at.y], [4, 2]);
});

Deno.test("free spot: none when the whole ground refuses, or for a building not open yet", () => {
  assertEquals(freeSpot(stocked(), rules, fire(1, 1), { blocked: () => "water_here" }), null);
  let asked = 0;
  assert(freeSpot(game(), rules, { ...fire(1, 1), build: "cabane_a" }, { blocked: () => (asked++, null) }) === null);
  assert(asked <= 3, "the search stops at the first answer that is not about the ground");
});
