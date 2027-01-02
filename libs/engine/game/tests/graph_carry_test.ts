/** The grid carried from the last one (roads/carry.ts) on a small camp: every change is checked against a full build. */
import { assert, assertEquals } from "jsr:@std/assert";
import { CARRY } from "../roads/carry.ts";
import { route } from "../roads/graph.ts";
import type { GameState, Point, Rules } from "../types.ts";
import { act, game } from "./helpers.ts";

const hut = (id: number, x: number, y: number) => ({ id, build: "hut", x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
const camp = (at: Point[]): GameState => ({ ...game(), placed: at.map((p, i) => hut(i + 1, p.x, p.y)), nextId: at.length + 1 });
const line = (x0: number, x1: number, y: number): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const lay = (s: GameState, tiles: Point[]) => act(s, { type: "path", tiles, on: true, kind: "earth" }).state;
const unlay = (s: GameState, tiles: Point[]) => act(s, { type: "path", tiles, on: false }).state;
const linked = (s: GameState, a: number, b: number) => route(s, a, b) !== null;

Deno.test("a carried grid gives the full grid after each change of a small camp", () => {
  const before = { derived: CARRY.derived, kept: CARRY.kept };
  CARRY.check = true;
  try {
    let s = camp([{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 4 }]);
    s = lay(s, line(1, 5, 0));
    assert(linked(s, 1, 2));
    s = unlay(s, [{ x: 3, y: 0 }]);
    assert(!linked(s, 1, 2));
    s = lay(s, [{ x: 3, y: 0 }]);
    assert(linked(s, 1, 2));
    s = lay(s, line(3, 3, 1).concat(line(3, 3, 2), line(3, 3, 3)));
    assert(linked(s, 1, 3) && linked(s, 3, 2));
    s = lay(s, [{ x: 2, y: 1 }]);
    s = lay(s, [{ x: 10, y: 10 }]);
    assert(linked(s, 1, 2));
    s = unlay(s, [{ x: 3, y: 2 }]);
    assert(!linked(s, 3, 2) && linked(s, 1, 2));
  } finally {
    CARRY.check = false;
  }
  assert(CARRY.derived > before.derived, "the change was carried at least once");
  assert(CARRY.kept + CARRY.dropped > before.kept);
});

Deno.test("two who ask in turn each keep their grid, and a building set or taken off is carried", () => {
  const kinds = { settings: { pathKinds: {} } } as unknown as Rules, before = { ...CARRY };
  CARRY.check = true;
  try {
    let s = lay(camp([{ x: 0, y: 0 }, { x: 6, y: 0 }]), line(1, 5, 0));
    const ask = () => [route(s, 1, 2), route(s, 1, 2, kinds)].every((r) => r !== null);
    assert(ask());
    const full = CARRY.full;
    s = { ...s, placed: [...s.placed, hut(3, 3, 1)] };
    assert(ask() && linked(s, 1, 3));
    s = { ...s, placed: s.placed.filter((p) => p.id !== 3) };
    assert(ask());
    assertEquals(CARRY.full, full, "no full build");
  } finally {
    CARRY.check = false;
  }
  assert(CARRY.derived > before.derived);
});
