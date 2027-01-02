/** The ground tools: what moves, what never does, the steps left, paint, undo, and the save. */
import { assert, assertEquals } from "@std/assert";
import { gradeLandOf } from "../land/grade.ts";
import { tileKey } from "../roads/graph.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce, STATE_VERSION } from "../state.ts";
import { brushMax, brushTiles, planGround, STEP } from "../land/terraform.ts";
import type { Action, GameState, Rules, WorldView } from "../types.ts";
import { R } from "./hameau.ts";

const rules = {
  ...R,
  items: [...R.items, { id: "shovel", name: "Pelle", color: "#888", tool: { family: "shovel", power: 1 }, ground: ["raise", "lower", "flatten", "smooth", "paint"] }],
  unlocks: [...R.unlocks, { id: "wide", name: "Large", cost: [], effects: { brush: 3 } }],
} as unknown as Rules;
/** Water west of x = -5, a flat ground at 1 elsewhere. */
const wet = (x: number) => x < -5;
const view = (shown: () => GameState): WorldView => ({
  water: (tiles) => tiles.filter((t) => wet(t.x)),
  ground: (tool, tiles, s, level, keep) => planGround(tool, tiles, { ...gradeLandOf(s, { level: () => 1, water: wet }), kept: keep }, level),
});
function start(): GameState {
  const s = newGame(R);
  return Object.assign(s, { tools: ["shovel"], player: null, paths: {}, placed: [] });
}
function play(s: GameState, a: Action) {
  const r = reduce(s, a, rules, view(() => s)), no = r.events.find((e) => e.type === "refused");
  return { s: r.state, no: no?.type === "refused" ? no.reason : undefined };
}
const at = (s: GameState, x: number, y: number) => s.earth?.[tileKey(x, y)] ?? 1;
const tool = (s: GameState, t: "raise" | "lower" | "flatten" | "smooth", x = 0, size = 1, level?: number) => play(s, { type: "ground", tool: t, tiles: brushTiles({ x, y: 0 }, size), level });

Deno.test("the brush: 1, 9, 21 and 37 tiles; its size comes from the researches", () => {
  assertEquals([1, 3, 5, 7].map((n) => brushTiles({ x: 0, y: 0 }, n).length), [1, 9, 21, 37]);
  assertEquals(brushMax({ unlocks: [] }, rules), 1);
  assertEquals(brushMax({ unlocks: ["wide"] }, rules), 3);
});

Deno.test("raising again and again leaves no step higher than the tools allow", () => {
  let s = start();
  for (let i = 0; i < 8; i++) s = tool(s, "raise").s;
  assertEquals(at(s, 0, 0), 1 + STEP);
  s = start();
  for (let i = 0; i < 20; i++) s = tool(s, "lower", 0, 7).s;
  for (let x = -5; x <= 5; x++) {
    for (let y = -5; y <= 5; y++) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) if (!wet(x)) assert(Math.abs(at(s, x, y) - at(s, x + dx, y + dy)) <= STEP, `${x},${y}`);
    }
  }
});

Deno.test("without the tool, on water, under a path or a building, nothing moves", () => {
  assertEquals(tool({ ...start(), tools: [] }, "raise").no, "ground_tool");
  assertEquals(tool(start(), "raise", -8).no, "ground_nothing");
  const s = start();
  s.paths["0,0"] = "earth";
  assertEquals(tool(s, "raise").no, "ground_nothing");
  const wide = tool(s, "raise", 0, 3).s;
  assertEquals([at(wide, 0, 0), at(wide, 1, 0)], [1, 2]);
});

Deno.test("flatten and smooth bring the ground back level; the undo gives it back exactly", () => {
  const up = tool(start(), "raise", 0, 3).s;
  assertEquals(at(tool(up, "flatten", 0, 5, 1).s, 1, 1), 1);
  const peak = tool(tool(start(), "raise").s, "raise").s;
  assert(at(tool(peak, "smooth").s, 0, 0) < 3);
  const back = play(up, { type: "groundBack", earth: brushTiles({ x: 0, y: 0 }, 3).map((t) => [t.x, t.y, null]) }).s;
  assertEquals(back.earth ?? {}, {});
});

Deno.test("paint changes no height, is cleaned, undone and kept in the save", () => {
  const tiles = brushTiles({ x: 0, y: 0 }, 3);
  const s = play(start(), { type: "ground", tool: "paint", tiles, coat: 4 }).s;
  assertEquals([Object.keys(s.paint ?? {}).length, s.earth], [9, undefined]);
  assertEquals(parse(serialize(s)).state?.paint, s.paint);
  assertEquals(play(s, { type: "ground", tool: "paint", tiles, coat: 0 }).s.paint, {});
  assertEquals(play(s, { type: "groundBack", paint: [[0, 0, null]] }).s.paint?.["0,0"], undefined);
});

Deno.test("a version 4 save opens unchanged", () => {
  const old = JSON.parse(serialize(start()));
  old.version = 4;
  const { state, problems } = parse(JSON.stringify(old));
  assertEquals(problems, []);
  assertEquals([state?.version, state?.paint], [STATE_VERSION, undefined]);
});
