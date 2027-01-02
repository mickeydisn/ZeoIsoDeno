import { assert, assertEquals } from "@std/assert";
import { gradeLandOf } from "../land/grade.ts";
import { gradePlot, gradeTown } from "../land/plot.ts";
import type { GameState, Point, WorldView } from "../types.ts";
import { give, hamlet, sim } from "./hameau.ts";
import { checkPlot } from "./plotCheck.ts";

const rect = (w: number, h: number, x = 0, y = 0): Point[] => Array.from({ length: w * h }, (_, i) => ({ x: x + i % w, y: y + Math.floor(i / w) }));
const SIZES: [number, number][] = [[1, 1], [2, 1], [2, 2], [2, 3], [3, 3], [4, 4], [5, 5]];

function land(level: (x: number, y: number) => number, o: { water?: (x: number, y: number) => boolean; state?: Partial<GameState> } = {}) {
  return gradeLandOf({ paths: {}, placed: [], ...o.state }, { level, water: o.water ?? (() => false) });
}

function plot(cells: Point[], l: ReturnType<typeof land>, r = 0) {
  const p = gradePlot(cells, l, { r });
  checkPlot(cells, l, p);
  return p;
}

Deno.test("every size on flat ground, on a slope and on a cliff", () => {
  for (const [w, h] of SIZES) {
    assertEquals(plot(rect(w, h), land(() => 4)).change, []);
    const slope = plot(rect(w, h), land((x) => Math.floor(x / 2)));
    assertEquals(slope.refused, undefined);
    const cliff = plot(rect(w, h), land((x) => x >= 1 ? 9 : 0));
    assertEquals(cliff.refused, w > 1 ? "grade_gap" : undefined);
  }
});

Deno.test("the gap allowed grows with the long side, and the refusal says both", () => {
  const stairs = (step: number) => land((x) => x > 0 ? step : 0);
  assertEquals(plot(rect(2, 2), stairs(2)).refused, undefined);
  assertEquals(plot(rect(2, 2), stairs(3)).refused, "grade_gap");
  assertEquals(plot(rect(3, 3), stairs(3)).refused, undefined);
  assertEquals(plot(rect(5, 5), stairs(4)).refused, undefined);
  const no = plot(rect(2, 2), stairs(5));
  assertEquals([no.gap, no.allowed], [5, 2]);
});

Deno.test("on a shore the water is never filled", () => {
  for (const [w, h] of SIZES) {
    const p = plot(rect(w, h), land((x) => x < 0 ? -12 : 0, { water: (x) => x < 0 }));
    assertEquals(p.change, []);
    assertEquals(p.walls, []);
  }
});

Deno.test("beside a building, a path and a rail: they do not move; a wall of three levels at most", () => {
  const cases: Partial<GameState>[] = [
    { placed: [{ cells: rect(1, 3, 2, 0) }] as GameState["placed"] },
    { paths: { "2,0": "stone", "2,1": "stone" } },
    { paths: { "2,0": "rail", "2,1": "rail" } },
  ];
  for (const state of cases) {
    const two = plot(rect(2, 2), land((x) => x >= 2 ? 2 : 0, { state }));
    assertEquals(two.refused, undefined);
    assertEquals(plot(rect(2, 2), land((x) => x >= 2 ? 8 : 0, { state })).refused, "grade_edge");
  }
  // before the front, one step only
  const front = land((_, y) => y >= 2 ? 2 : 0, { state: { paths: { "0,2": "stone", "1,2": "stone" } } });
  const p = plot(rect(2, 2), front, 0);
  assertEquals(p.level, 1);
});

/** The rules with a land of one function that grades. */
const graded = (_s0: GameState, level: (x: number, y: number) => number): WorldView => ({
  plot: (cells, s, r) => gradePlot(cells, gradeLandOf(s, { level, water: () => false }), { r }),
});

Deno.test("the rules: placing grades, demolishing leaves it flat, undo gives the ground back exactly", () => {
  const hill = (x: number) => x >= 61 ? 2 : 0;
  const s = give(hamlet([]).s, { wood: 40, stone: 20 });
  s.player = { x: 60, y: 60 };
  const view = graded(s, hill), at = { type: "place" as const, build: "woodpile", x: 60, y: 60, r: 0, cells: rect(2, 2, 60, 60) };
  assertEquals(sim(s, at).state.earth, undefined); // the option is off
  const placed = sim(s, at, view);
  assertEquals(placed.events.filter((e) => e.type === "refused"), []);
  const built = placed.state, id = built.placed.at(-1)!.id;
  assert(Object.keys(built.earth ?? {}).length > 0);
  assertEquals(sim(built, { type: "dismantle", id }, view).state.earth, built.earth);
  // undoing the placing sends the ground back with the removal
  const earth = Object.keys(built.earth!).map((k) => [...k.split(",").map(Number), null] as [number, number, null]);
  assertEquals(sim(built, { type: "dismantle", id, earth }, view).state.earth, {});
  const no = sim(s, at, graded(s, (x) => x >= 61 ? 9 : 0)).events.find((e) => e.type === "refused");
  assert(no?.type === "refused" && no.reason === "grade_gap");
  assertEquals(no.text, "Trop de dénivelé : 9 niveaux, 2 au plus.");
});

Deno.test("a town: flat plots, streets of one step at most; too rough, refused", () => {
  const things = [{ build: "campfire", x: 0, y: 0, r: 0, w: 1, h: 1 }, { build: "hut", x: 4, y: 0, r: 0, w: 2, h: 2 }, { build: "hut", x: -4, y: 0, r: 0, w: 2, h: 2 }];
  const paving = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`${i - 4},3`, true as const]));
  const l = land((x) => x);
  const t = gradeTown({ things, paving }, l);
  assertEquals(t.plots.length, 3);
  const to = new Map(t.change.map((c) => [`${c.x},${c.y}`, c.to])), at = (x: number, y: number) => to.get(`${x},${y}`) ?? l.level(x, y);
  for (const p of t.plots) for (const c of rect(p.thing.w, p.thing.h, p.thing.x, p.thing.y)) assertEquals(at(c.x, c.y), p.level);
  for (let x = -4; x < 7; x++) assert(Math.abs(at(x + 1, 3) - at(x, 3)) <= 1);
  assertEquals(gradeTown({ things, paving }, land((x) => x * 9)).refused, "grade_town");
});
