/**
 * End to end, on the real rules: carriers on rail, a jam told by the flow view, and coal carried to
 * a steam engine that drives a workshop.
 *
 *   deno test -A apps/game-rules/tests/chains_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { flows } from "@iso-engine/game/goods/flows.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { GameState, PathTile, Placed, Rules } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const raw = JSON.parse(await readGameText());
Object.assign(raw.settings, { arrivalFirst: 1, arrivalEvery: 1 });
const R: Rules = checkRules(raw).rules;

/** A camp where the buildings are already there, along one path on the row 1. */
function camp(age: number, kind: PathTile, builds: [string, number, number, Partial<Placed>?][], length = 24): GameState {
  const s = newGame(R, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -8, y: 1 } });
  s.age = age;
  // a fire: without one no citizen comes
  s.placed.push({ id: s.nextId++, build: "campfire", x: 0, y: 2, r: 0, cells: [{ x: 0, y: 2 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  s.paths = Object.fromEntries(Array.from({ length }, (_, x) => [`${x},1`, kind]));
  for (const [build, x, y, more] of builds) {
    s.placed.push({ id: s.nextId++, build, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  }
  return s;
}

/** Plays `seconds`, looking at the state after each step. */
function play(s: GameState, seconds: number, look: (s: GameState) => void = () => {}): GameState {
  for (let i = 0; i < seconds * 4; i++) {
    s = reduce(s, { type: "tick", dt: 0.25 }, R).state;
    look(s);
  }
  return s;
}

/** The biggest load a carrier took from the warehouse to the mill on this kind of path. */
function biggestLoad(kind: PathTile): number {
  const s = camp(6, kind, [
    ["hut", 0, 0],
    ["warehouse", 4, 0, { store: [{ id: "clay", n: 300 }, { id: "coal", n: 150 }] }],
    ["relay", 2, 2],
    ["kiln", 20, 0],
  ]);
  let most = 0;
  play(s, 90, (now) => now.citizens.forEach((c) => most = Math.max(most, c.carry?.n ?? 0)));
  return most;
}

Deno.test("chains: on rail a carrier takes four times its load", () => {
  const onFoot = biggestLoad("earth"), onRail = biggestLoad("rail");
  assert(onFoot > 0, "nothing was carried");
  // the mill holds 12 of each: the load on rail is also limited by the room there
  assertEquals(onRail, Math.min(onFoot * R.settings.pathKinds.rail.load!, R.builds.find((b) => b.id === "kiln")!.workshop!.inCap));
  assert(onRail > onFoot, `rail ${onRail}, earth ${onFoot}`);
});

Deno.test("chains: a crowded path is told as a jam by the flow view", () => {
  const set = R.settings;
  const narrow: Rules = { ...R, settings: { ...set, pathKinds: { ...set.pathKinds, earth: { speed: 1, cap: 5 } } } };
  const s = camp(2, "earth", [["hut", 0, 0], ["warehouse", 4, 0]]);
  const why = (state: GameState) => flows(state, narrow).buildings.find((b) => b.build === "warehouse")!.why?.code;
  assertEquals(why(s), undefined);
  s.traffic = { "4,1": [50, s.time] };
  assertEquals(why(s), "jam");
});

Deno.test("chains: carriers bring the coal to the steam engine, and the steam saw cuts planks", () => {
  const s = camp(6, "earth", [
    ["hut", 0, 0],
    ["hut", 1, 0],
    ["warehouse", 4, 0, { store: [{ id: "coal", n: 60 }, { id: "wood", n: 120 }] }],
    ["relay", 2, 2],
    ["steamengine", 8, 0],
    ["steamsaw", 12, 0],
  ]);
  let fed = 0;
  const end = play(s, 180, (now) => fed = Math.max(fed, now.placed.find((p) => p.build === "steamengine")!.input.find((x) => x.id === "coal")?.n ?? 0));
  assert(fed > 0, "no coal reached the engine");
  assert((end.stats.produced.plank ?? 0) > 0, JSON.stringify(flows(end, R).buildings.map((b) => [b.build, b.why?.code])));
});
