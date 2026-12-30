/**
 * Far crowds: the same production computed by rate as walked (within 5 %), and the cost of a step
 * with 1000 citizens (under 6 ms).
 *   deno test -A libs/engine/game/tests/far_test.ts
 */
import { assert } from "@std/assert";
import { limit } from "./calibrate.ts";
import { newGame, reduce } from "../state.ts";
import { extractorOf } from "../sites/levels.ts";
import type { Citizen, GameState, Placed, Rules, WorldView } from "../types.ts";
import { R } from "./hameau.ts";

const settings = (near: number): Rules => ({ ...R, settings: { ...R.settings, nearCitizens: near, nearRadius: 10 } });
const view: WorldView = {
  near: (x, y) => Array.from({ length: 12 }, (_, i) => ({ x: Math.round(x) + 2 + (i % 4), y: Math.round(y) - 2 - Math.floor(i / 4), sheet: "VoxTree", label: "vox_tree_oak", n: 100000 })),
};

/** Rows of: a hut, a gatherer four tiles away, a big woodpile, joined by a path. */
export function rows(n: number, crew = 1): GameState {
  const s = newGame(R, { seed: 4, start: { x: -500, y: -500 } });
  let id = 1;
  const add = (build: string, x: number, y: number) => {
    const p: Placed = { id: id++, build, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
    s.placed.push(p);
    return p;
  };
  for (let i = 0; i < n; i++) {
    const x = (i % 25) * 16, y = Math.floor(i / 25) * 8;
    const hut = add("hut", x, y), post = add("gatherer", x + 8, y);
    add("woodpile", x + 3, y + 2);
    for (let k = 1; k < 8; k++) s.paths[`${x + k},${y}`] = true;
    s.paths[`${x + 3},${y + 1}`] = true;
    for (let k = 0; k < crew; k++) {
      const cit: Citizen = { id: id++, name: "a", home: hut.id, job: post.id, depot: null, phase: "gather", x: post.x, y: post.y, carry: null, route: [], leg: 0, timer: 0, why: null };
      post.worker ??= cit.id;
      s.citizens.push(cit);
    }
  }
  s.nextId = id;
  return s;
}

function wood(rules: Rules, v: WorldView | undefined): number {
  let s = rows(4);
  for (let t = 0; t < 1800; t++) {
    s = reduce(s, { type: "tick", dt: 1 }, rules, v).state;
    for (const p of s.placed) p.store = []; // the woodpiles never fill up
  }
  return s.stats.produced.wood ?? 0;
}

Deno.test("foules lointaines : la même production qu'en marchant, à 5 % près", () => {
  const g = R.builds.find((b) => b.id === "gatherer")!; assert(extractorOf(g, { part: { radius: 2 } } as Placed)!.radius === g.extractor!.radius + 2); // one reading, near and far
  for (const [name, v] of [["sans monde", undefined], ["avec arbres", view]] as const) {
    const walked = wood(settings(1000), v), rate = wood(settings(0), v);
    console.log(`${name} : marché ${walked}, au débit ${rate}`);
    assert(Math.abs(rate - walked) <= walked * 0.05, `${name}: ${walked} / ${rate}`);
  }
});

Deno.test("foules lointaines : un poste s'arrête à sa limite, de près comme de loin", () => {
  for (const near of [1000, 0]) {
    let s = rows(1);
    s.placed.find((p) => p.build === "gatherer")!.conf = { stopAt: 30 };
    for (let t = 0; t < 1800; t++) s = reduce(s, { type: "tick", dt: 1 }, settings(near), view).state;
    const held = s.stats.produced.wood ?? 0;
    assert(held >= 30 && held < 50, `${near}: ${held}`);
  }
});

Deno.test("banc : un pas avec 1000 habitants reste sous 6 ms", () => {
  const rules: Rules = { ...R, settings: { ...R.settings, nearCitizens: 150, needsFrom: 1, nightFrom: 1, weatherFrom: 1 } };
  let s = rows(100, 10); // 100 posts of ten people
  for (let t = 0; t < 30; t++) s = reduce(s, { type: "tick", dt: 1 }, rules).state;
  const steps = 100;
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) s = reduce(s, { type: "tick", dt: 0.05 }, rules).state;
  const ms = (performance.now() - t0) / steps;
  console.log(`banc : ${s.citizens.length} habitants, ${s.placed.length} bâtiments, un pas = ${ms.toFixed(2)} ms`);
  assert(ms < limit(6), `${ms} ms`);
});
