/**
 * The cost of a step: 200 buildings, 40 citizens, a lattice of path tiles. The time of one step is
 * printed (it must stay far under a frame); the test only fails if a step takes more than 50 ms.
 *   deno test -A libs/engine/game/tests/bench_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { limit } from "./calibrate.ts";
import { linkedTo, routeSpan, newGraphIndex, route } from "../roads/graph.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";
import { R } from "./hameau.ts";

export function bigCamp(buildings = 200): GameState {
  const s = newGame(R, { seed: 9, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  // path lattice: a row every 3 tiles, a column every 12
  const high = Math.ceil(buildings / 200) * 30;
  for (let x = 0; x < 120; x++) for (let y = 0; y < high; y++) if (y % 3 === 0 || x % 12 === 0) s.paths[`${x},${y}`] = true;
  const kinds = ["hut", "campfire", "woodpile", "gatherer", "fibrepicker", "ropewalk", "carpenter", "relay", "stonepicker", "gatherer"];
  let id = 1;
  const free = (x: number, y: number) => !s.paths[`${x},${y}`];
  for (let i = 0; id <= buildings; i++) {
    const x = 1 + (i * 3) % 118, y = 1 + 3 * (Math.floor((i * 3) / 118) % (high / 3));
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
  assert(ms < limit(50), `${ms} ms`);
});

/** The first step, then 200 steps: their mean and the worst one, in milliseconds. */
function crowd() {
  let s = bigCamp(900);
  const huts = s.placed.filter((p) => p.build === "hut");
  for (let i = 0; i < 300; i++) {
    const home = huts[i % huts.length];
    s.citizens.push({ id: s.nextId++, name: "Ama", home: home.id, job: null, depot: null, phase: "idle", x: home.x, y: home.y, carry: null, route: [], leg: 0, timer: 1, why: null });
  }
  const step = () => {
    const t0 = performance.now();
    s = reduce(s, { type: "tick", dt: 0.05 }, R).state;
    return performance.now() - t0;
  };
  const first = step();
  const next = Array.from({ length: 200 }, step);
  assert(s.placed.length >= 900 && s.citizens.filter((z) => z.job !== null).length >= 300);
  return { first, mean: next.reduce((a, b) => a + b, 0) / next.length, worst: Math.max(...next) };
}

Deno.test("banc : 900 bâtiments et 300 habitants sans travail", () => {
  // the best of 3 runs: the PC is shared, and a single run also measures the others
  const runs = [crowd(), crowd(), crowd()];
  const best = (k: "first" | "mean" | "worst") => Math.min(...runs.map((r) => r[k]));
  console.log(`banc : premier pas ${best("first").toFixed(0)} ms, puis ${best("mean").toFixed(2)} ms (le pire ${best("worst").toFixed(0)} ms)`);
  assert(best("first") < limit(300), `first step ${best("first")} ms`);
  assert(best("mean") < limit(8), `next steps ${best("mean")} ms`);
  assert(best("worst") < limit(30), `worst step ${best("worst")} ms`);
});

Deno.test("banc : le chemin gardé est le même que le chemin cherché à neuf", () => {
  const s = bigCamp(200);
  const index = newGraphIndex();
  const ids = s.placed.map((p) => p.id);
  for (let i = 0; i < 300; i++) {
    const a = ids[(i * 7) % 12], b = ids[(i * 13 + 5) % ids.length];
    assertEquals(route(s, a, b, R, undefined, index), route(s, a, b, R), `${a} > ${b}`);
  }
  // and the buildings said linked are those a way leads to, also when the paths are cut in several networks
  const parts = { ...s, paths: Object.fromEntries(Object.entries(s.paths).filter((_, i) => i % 9 !== 4)) };
  for (const st of [s, parts]) {
    const at = newGraphIndex(), far = newGraphIndex();
    for (const a of ids.filter((_, i) => i % 23 === 0)) {
      const set = linkedTo(st, a, R, undefined, at);
      for (const b of ids) assertEquals(set.has(b), a === b || routeSpan(st, a, b, R, undefined, far) !== null, `${a} > ${b}`);
    }
  }
  // a new path list (a tile taken off) is seen at once
  const cut = { ...s, paths: {} };
  assertEquals(route(cut, ids[0], ids[5], R, undefined, index), null);
});
