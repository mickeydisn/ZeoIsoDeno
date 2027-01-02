/** A path climbing beside another puts its step on the same row, and the sides follow (grade.ts). */
import { assert, assertEquals } from "@std/assert";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import { tileKey } from "../roads/graph.ts";
import type { GameState, Point } from "../types.ts";
import { giveBack, keepGrade } from "../land/gradeEarth.ts";

const row = (y: number): Point[] => Array.from({ length: 14 }, (_, x) => ({ x, y }));
/** The ground steps up at x = 5 along row 0 and above, at x = 8 below. */
const skew = (x: number, y: number) => x >= (y <= 0 ? 5 : 8) ? 2 : 1;

function lay(s: GameState, y: number) {
  const g = gradeLine("earth", row(y), gradeLandOf(s, { level: skew, water: () => false }));
  assertEquals(g.refused, undefined);
  for (const c of row(y)) s.paths[tileKey(c.x, c.y)] = "earth";
  keepGrade(s, g);
  return g;
}
const game = (placed: Point[] = []) => ({ paths: {}, placed: placed.length ? [{ cells: placed }] : [] }) as unknown as GameState;
const at = (s: GameState, x: number, y: number) => s.earth?.[tileKey(x, y)] ?? skew(x, y);

for (const [first, second] of [[0, 1], [1, 0]]) {
  Deno.test(`side by side, row ${first} first: the second path steps where the first does, its side too`, () => {
    const s = game();
    lay(s, first);
    const before = row(first).map((c) => at(s, c.x, c.y));
    lay(s, second);
    assertEquals(row(first).map((c) => at(s, c.x, c.y)), before, "the first path does not move");
    assertEquals(row(second).map((c) => at(s, c.x, c.y)), before);
    const side = second > first ? second + 1 : second - 1;
    assertEquals(row(side).map((c) => at(s, c.x, c.y)), before);
    // and the far side of the first one, over it
    assertEquals(row(first - (side - second)).map((c) => at(s, c.x, c.y)), before);
  });
}

Deno.test("steps far apart: the second path follows all the way, no dip halfway", () => {
  const far = (x: number, y: number) => x >= (y <= 0 ? 12 : 3) ? 2 : 1, s = game();
  for (const y of [0, 1]) {
    const g = gradeLine("earth", row(y), gradeLandOf(s, { level: far, water: () => false }));
    for (const c of row(y)) s.paths[tileKey(c.x, c.y)] = "earth";
    keepGrade(s, g);
  }
  const levels = (y: number) => row(y).map((c) => s.earth?.[tileKey(c.x, c.y)] ?? far(c.x, c.y));
  assertEquals(levels(1), levels(0));
});

Deno.test("a building beside the climb keeps its ground", () => {
  const house = [{ x: 6, y: 2 }, { x: 7, y: 2 }];
  const s = game(house);
  lay(s, 0);
  lay(s, 1);
  for (const c of house) assertEquals(at(s, c.x, c.y), skew(c.x, c.y));
  // nor anything behind it
  assertEquals(at(s, 6, 3), skew(6, 3));
});

Deno.test("undoing the second path gives every tile back", () => {
  const s = game();
  lay(s, 0);
  const before = { ...s.earth }, g = lay(s, 1);
  assert(g.change.length > 0);
  for (const c of row(1)) delete s.paths[tileKey(c.x, c.y)];
  giveBack(s, g.change.map((c) => [c.x, c.y, before[tileKey(c.x, c.y)] ?? null]));
  assertEquals(s.earth, before);
});

Deno.test("a road two wide whose own line is all taken: a clean refusal, no crash", () => {
  const land = gradeLandOf(game(), { level: skew, water: () => false }), line = row(0).slice(0, 5);
  // only the tiles beside the line are left to lay
  const road = line.map((c) => ({ x: c.x, y: 1 }));
  assertEquals(gradeLine("earth", line, land, { road, clean: true }).refused, "grade_clean");
  assertEquals(gradeLine("earth", line, land, { road }).refused, undefined);
});
