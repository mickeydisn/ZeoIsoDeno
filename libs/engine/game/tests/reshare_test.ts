/**
 * After an action the unchanged objects are given back and the actions of the hand share the tiles and the routes:
 * the game must be the same, bit for bit, as with every memory emptied at every step, and nothing given may be changed.
 */
import { assert, assertEquals } from "@std/assert";
import { reduce, TICK_CLONE } from "../state.ts";
import type { Action, GameState, Point } from "../types.ts";
import { camp, forest, pathTiles, rules } from "./helpers.ts";

const view = forest(4, 0, 6);
const row = (y: number, from: number, to: number): Point[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

function freeze<T>(o: T): T {
  if (typeof o === "object" && o && !Object.isFrozen(o)) Object.values(Object.freeze(o)).forEach(freeze);
  return o;
}

/** A camp where the way from the post to the pile goes a long way round. */
function longWay(): GameState {
  const tiles = [...row(-4, 1, 3), ...[-3, -2, -1].flatMap((y) => [{ x: 1, y }, { x: 3, y }]), { x: 1, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 1 }];
  return reduce(camp({ path: false, view }).state, { type: "path", tiles, on: true }, rules, view).state;
}

/** Plays each action then some steps; `cold`: full copies, and nothing is kept from a step to the next. */
function play(from: GameState, actions: Action[], cold: boolean): string[] {
  let s = from;
  const out: string[] = [];
  const act = (a: Action) => {
    const r = reduce(cold ? structuredClone(s) : s, a, rules, view);
    assertEquals(r.events.filter((e) => e.type === "refused"), []);
    s = r.state;
    out.push(JSON.stringify(s));
  };
  TICK_CLONE.fast = !cold;
  try {
    for (const a of actions) {
      act(a);
      for (let i = 0; i < 200; i++) act({ type: "tick", dt: 0.25 });
    }
  } finally {
    TICK_CLONE.fast = true;
  }
  return out;
}

Deno.test("a way shortened, cut, a building taken down on it: the same game with the memory kept and emptied", () => {
  const start = freeze(structuredClone(longWay()));
  const actions: Action[] = [
    { type: "path", tiles: pathTiles(), on: true }, // shortens the way
    { type: "path", tiles: [{ x: 2, y: 0 }], on: false }, // cuts the short one
    { type: "move", x: 3, y: 2 },
    { type: "dismantle", id: start.placed.find((p) => p.build === "woodpile")!.id }, // the building goes
    { type: "place", build: "woodpile", x: 2, y: 2, r: 0, cells: [{ x: 2, y: 2 }] },
  ];
  const kept = play(start, actions, false), cold = play(start, actions, true);
  assertEquals(kept.length, cold.length);
  kept.forEach((s, i) => assert(s === cold[i], `step ${i} differs`));
  assert(kept.some((s) => (JSON.parse(s) as GameState).citizens.some((z) => z.route)), "somebody walked");
});

Deno.test("an action gives back what it did not change", () => {
  const before = freeze(structuredClone(longWay()));
  const after = reduce(before, { type: "path", tiles: [{ x: 4, y: -4 }], on: true }, rules, view).state;
  assert(after.placed[0] !== before.placed[0]);
  assert(after.placed[0].cells === before.placed[0].cells);
  assert(after.paths !== before.paths);
  assert(reduce(after, { type: "move", x: 0, y: 1 }, rules, view).state.paths === after.paths);
});

Deno.test("the setting, the stock and the work of a building: the light copy gives the same game as a full one", () => {
  const camp = longWay(), pile = camp.placed.find((p) => p.build === "woodpile")!, post = camp.placed.find((p) => rules.builds.find((b) => b.id === p.build)?.extractor)!;
  const at = { x: pile.x + 1, y: pile.y + 1 }, site = camp.nextId;
  const start = freeze(reduce(camp, { type: "place", build: "woodpile", ...at, r: 0, cells: [at] }, rules, view).state);
  const actions: Action[] = [
    { type: "move", x: pile.x, y: pile.y },
    { type: "work", id: site, dt: 0.1 },
    { type: "configure", id: post.id, set: { off: true } },
    { type: "configure", id: post.id, set: { off: false, crew: 1 } },
    { type: "take", id: pile.id, item: "wood", n: 1 },
    { type: "deposit", id: pile.id, item: "wood", n: 1 },
  ];
  assertEquals(play(start, actions, false), play(start, actions, true));
});
