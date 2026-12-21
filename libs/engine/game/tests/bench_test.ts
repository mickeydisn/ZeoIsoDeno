/**
 * The cost of a step: 200 buildings, 40 citizens, a lattice of path tiles. The time of one step is
 * printed (it must stay far under a frame); the test only fails if a step takes more than 50 ms.
 *   deno test -A libs/engine/game/tests/bench_test.ts
 */
import { assert } from "@std/assert";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";
import { R } from "./hameau.ts";

export function bigCamp(): GameState {
  const s = newGame(R, { seed: 9, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  // path lattice: a row every 3 tiles, a column every 12
  for (let x = 0; x < 120; x++) for (let y = 0; y < 30; y++) if (y % 3 === 0 || x % 12 === 0) s.paths[`${x},${y}`] = true;
  const kinds = ["hut", "campfire", "woodpile", "gatherer", "fibrepicker", "ropewalk", "carpenter", "relay", "stonepicker", "gatherer"];
  let id = 1;
  const free = (x: number, y: number) => !s.paths[`${x},${y}`];
  for (let i = 0; id <= 200; i++) {
    const x = 1 + (i * 3) % 118, y = 1 + 3 * (Math.floor((i * 3) / 118) % 10);
    if (!free(x, y) || s.placed.some((p) => p.x === x && p.y === y)) continue;
    const build = kinds[id % kinds.length];
    const p: Placed = { id: id++, build, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
    s.placed.push(p);
  }
  s.nextId = id;
  return s;
}

Deno.test("banc : un pas avec 200 bâtiments et 40 habitants", () => {
  let s = bigCamp();
  // let the citizens walk in and take their jobs (without the page's world: the plants never run out)
  for (let t = 0; t < 300 && s.citizens.length < 40; t += 5) s = reduce(s, { type: "tick", dt: 5 }, R).state;
  for (let t = 0; t < 120; t += 5) s = reduce(s, { type: "tick", dt: 5 }, R).state;
  const busy = s.citizens.filter((z) => z.job !== null).length;
  const steps = 200;
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) s = reduce(s, { type: "tick", dt: 0.05 }, R).state;
  const ms = (performance.now() - t0) / steps;
  console.log(`banc : ${s.placed.length} bâtiments, ${s.citizens.length} habitants (${busy} au travail), un pas de 0,05 s = ${ms.toFixed(2)} ms`);
  assert(s.placed.length >= 200 && s.citizens.length >= 38);
  assert(ms < 50, `${ms} ms`);
});
