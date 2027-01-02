import { assert, assertEquals } from "@std/assert";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import { parse, serialize } from "../saves/save.ts";
import type { GameState, PathKind, Point } from "../types.ts";
import { checkGrade } from "./gradeCheck.ts";
import { hamlet, sim } from "./hameau.ts";
import { dropRamps, earthOf, keepGrade } from "../land/gradeEarth.ts";

const straight = (n: number, y = 0): Point[] => Array.from({ length: n }, (_, x) => ({ x, y }));

/** A land of one function, with what is laid and built on it. */
function land(level: (x: number, y: number) => number, o: { water?: (x: number, y: number) => boolean; state?: Partial<GameState> } = {}) {
  return gradeLandOf({ paths: {}, placed: [], ...o.state }, { level, water: o.water ?? (() => false) });
}

function graded(kind: PathKind, cells: Point[], l: ReturnType<typeof land>) {
  const g = gradeLine(kind, cells, l);
  if (!g.refused) checkGrade(kind, cells, l, g);
  return g;
}

Deno.test("flat ground: nothing moves", () => {
  const g = graded("rail", straight(20), land(() => 3));
  assertEquals([g.change, g.ramps, g.refused], [[], [], undefined]);
});

Deno.test("a hill: a path goes up by steps, a rail by ramps of two tiles", () => {
  const hill = land((x) => x < 5 ? 0 : x < 12 ? 2 : 0);
  const path = graded("gravel", straight(20), hill), rail = graded("rail", straight(20), hill);
  assertEquals(path.ramps, []);
  assert(path.change.length > 0);
  assertEquals(rail.ramps.length, 8); // two levels up, two down
  assertEquals(rail.ramps[0].up, "NE");
  assertEquals(rail.ramps[7].up, "SW");
  assertEquals(rail.ramps.slice(0, 2).map((r) => r.half), ["low", "high"]);
});

Deno.test("a valley one level deep is filled or ramped, a deep one is bridged", () => {
  const shallow = graded("rail", straight(16), land((x) => x === 8 ? -1 : 0));
  assertEquals(earthOf(shallow).fill.some((p) => p.x === 8 && p.y === 0), true);
  const deep = graded("rail", straight(16), land((x) => x > 6 && x < 10 ? -20 : 0));
  assertEquals(deep.bridges.map((b) => b.x), [7, 8, 9]);
  assert(!deep.change.some((c) => c.x >= 7 && c.x <= 9 && c.y === 0));
});

Deno.test("a river: the line crosses on a flat bridge, the water is not moved", () => {
  for (const kind of ["earth", "rail"] as const) {
    const g = graded(kind, straight(16), land((x) => x > 5 && x < 9 ? -4 : 1, { water: (x) => x > 5 && x < 9 }));
    assertEquals(g.bridges.map((b) => b.x), [6, 7, 8]);
    assertEquals(new Set(g.levels.slice(6, 9)).size, 1);
  }
});

Deno.test("a cliff too high is refused with words for the player", () => {
  const g = graded("rail", straight(16), land((x) => x < 8 ? 0 : 30));
  assertEquals(g.refused, "grade_steep");
  assertEquals(g.change, []);
});

Deno.test("along a building: its ground does not move", () => {
  const state = { placed: [{ cells: [{ x: 5, y: 1 }, { x: 6, y: 1 }] }] } as unknown as GameState;
  const l = land((x) => x >= 6 ? 2 : 0, { state });
  const g = graded("stone", straight(12), l);
  assert(g.change.every((c) => !(c.y === 1 && (c.x === 5 || c.x === 6))));
  assertEquals(graded("stone", [{ x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 }], l).refused, "grade_fixed");
});

Deno.test("a curve on a slope: the ramps stay on the straight parts, else it is refused", () => {
  const corner = [...straight(6), ...[1, 2, 3, 4, 5, 6].map((y) => ({ x: 5, y }))];
  const g = graded("rail", corner, land((x, y) => x + y >= 8 ? 1 : 0));
  assertEquals(g.refused, undefined);
  assert(g.ramps.every((r) => !(r.x === 5 && r.y === 0)));
  // a staircase has no straight run long enough
  const stairs = Array.from({ length: 12 }, (_, i) => ({ x: Math.ceil(i / 2), y: Math.floor(i / 2) }));
  assertEquals(graded("rail", stairs, land((x) => x >= 3 ? 30 : 0)).refused, "grade_steep");
  assertEquals(graded("rail", stairs, land((x) => x >= 3 ? 1 : 0)).refused, undefined); // cut or filled, no ramp
});

Deno.test("a line that crosses another takes its level, and does not move it", () => {
  const s = { paths: {}, placed: [] } as unknown as GameState;
  for (let y = -4; y <= 4; y++) s.paths[`8,${y}`] = "stone";
  const l = gradeLandOf(s, { level: (x) => x === 8 ? 2 : 0, water: () => false });
  const g = graded("earth", straight(16), l);
  assertEquals(g.levels[8], 2);
  assert(g.change.every((c) => c.x !== 8));
});

Deno.test("a second rail joining the end of the first starts at its height", () => {
  const s = { paths: { "-1,0": "rail" }, placed: [], earth: { "-1,0": 2 } } as unknown as GameState;
  const l = gradeLandOf(s, { level: () => 0, water: () => false });
  const g = graded("rail", straight(14), l);
  assertEquals(g.levels[0], 2);
  assertEquals(g.levels[13], 0);
});

Deno.test("the sides of a wide street take the level of its line", () => {
  const line = straight(8), side = straight(8, 1);
  const g = gradeLine("stone", [...line, ...side], land((x, y) => x === 4 ? 2 + y : 0));
  assertEquals(g.levels.slice(8), g.levels.slice(0, 8));
});

Deno.test("the rules: a page that grades keeps the earth, removing the line leaves it, undo gives it back", () => {
  const world = (s: GameState) => ({ grade: (kind: PathKind, tiles: Point[]) => gradeLine(kind, tiles, gradeLandOf(s, { level: (x) => x >= 40 ? 3 : 0, water: () => false })) });
  let s = hamlet([]).s;
  const tiles = straight(10, 60).map((p) => ({ x: p.x + 35, y: p.y }));
  const plain = sim(s, { type: "path", tiles, on: true }).state;
  assertEquals([plain.earth, plain.ramps], [undefined, undefined]); // the option is off
  s = sim(s, { type: "path", tiles, on: true }, world(s)).state;
  assert(Object.keys(s.earth ?? {}).length > 0);
  const earth = s.earth!, off = sim(s, { type: "path", tiles, on: false }).state;
  assertEquals(off.earth, earth);
  const back = sim(off, { type: "path", tiles, on: false, earth: Object.keys(earth).map((k) => [...k.split(",").map(Number), null] as [number, number, null]) });
  assertEquals(back.state.earth, earth); // nothing to erase: refused
  const undone = sim(s, { type: "path", tiles, on: false, earth: Object.keys(earth).map((k) => [...k.split(",").map(Number), null] as [number, number, null]) }).state;
  assertEquals(undone.earth, {});
});

Deno.test("the earth and the ramps are saved; an old save has none", () => {
  const s = hamlet([]).s;
  assertEquals(parse(serialize(s)).state!.earth, undefined);
  const l = land((x) => x >= 6 ? 1 : 0), g = gradeLine("rail", straight(12), l);
  const kept = { ...s };
  keepGrade(kept, g);
  const read = parse(serialize(kept)).state!;
  assertEquals([read.earth, read.ramps], [kept.earth, kept.ramps]);
  // one half taken off: the whole ramp goes, the ground stays
  dropRamps(kept, [`${g.ramps[1].x},${g.ramps[1].y}`]);
  assertEquals(kept.ramps, {});
  assertEquals(kept.earth, read.earth);
});
