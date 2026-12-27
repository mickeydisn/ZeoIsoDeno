/**
 * A save read back is the same game: at many moments of the robot's games on the REAL rules,
 * `parse(serialize(s))` equals `s`, and playing on from both gives the same state.
 *
 *   deno test -A apps/game-rules/tests/reload_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import { weatherAt } from "@iso-engine/game/weather.ts";
import type { GameState, Rules, WorldView } from "@iso-engine/game/types.ts";
import { playthrough } from "../tools/playthrough.ts";
import { recall } from "../tools/robot/checkpoints.ts";
import { realWorld } from "../tools/robot/world.ts";
import { LAND, playRules } from "../tools/robot/playRules.ts";

const real = await playRules();
const rules = { ...real, settings: { ...real.settings, townTransport: true } };
const world = realWorld(rules, undefined, undefined, LAND);

/** Plays on for `seconds`, in steps of half a second. */
function playOn(s: GameState, rules: Rules, view: WorldView, seconds: number): GameState {
  for (let t = 0; t < seconds; t += 0.5) s = reduce(s, { type: "tick", dt: 0.5 }, rules, view).state;
  return s;
}

/** The state as written: what `JSON` cannot hold (an `undefined`) is not a difference. Nor is `asked`, which is not read back: it is asked again. */
const written = (s: GameState) => JSON.parse(serialize(s), (k, v) => k === "asked" ? undefined : v);

function same(s: GameState, rules: Rules, view: WorldView, at: string) {
  const { state, problems } = parse(serialize(s));
  assertEquals(problems, [], at);
  assertEquals(written(state!), written(s), `${at}: read back`);
  assertEquals(written(playOn(state!, rules, view, 300)), written(playOn(s, rules, view, 300)), `${at}: played on`);
}

const kept = (name: string) => parse(recall(rules, name).save).state!;

Deno.test("reload: saves made all along the robot's games give the same game", () => {
  const moments: GameState[] = [];
  let next = 0;
  const { player } = playthrough(rules, world, {
    lastAge: 2,
    minutes: 25,
    onStep: (p) => {
      if (p.s.time >= next) (moments.push(p.s), next = p.s.time + 90);
    },
  });
  moments.push(player.s);
  assert(moments.length > 10, `${moments.length} moments`);
  for (const [i, s] of moments.entries()) same(s, rules, world.view, `moment ${i}, ${s.time.toFixed(0)} s`);
  // and the later ages, from the kept games
  for (const name of ["age4", "age6", "age7"]) same(kept(name), rules, world.view, name);
});

Deno.test("reload: in bad weather, with a second town founded", () => {
  const s = kept("age5");
  s.unlocks.push(...rules.unlocks.filter((u) => u.effects.towns && !s.unlocks.includes(u.id)).map((u) => u.id));
  const level = rules.townLevels!.find((l) => l.id === 1)!;
  const depot = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "depot")!;
  depot.store = [...depot.store.filter((x) => !level.wants.some((w) => w.id === x.id)), ...level.wants.map((w) => ({ ...w }))];
  // the first moment from now when the sky is not clear
  while (weatherAt(s.seed, s.time, rules, s.clockStart).kind === "clear") s.time += 60;
  const biome = rules.biomes!.find((b) => !b.home && !b.world)!.id;
  const home = s.home ?? { x: 0, y: 0 };
  const founded = reduce(s, { type: "foundTown", x: home.x + 200, y: home.y, biome, name: "Port-Sel" }, rules, world.view);
  assertEquals(founded.state.towns?.length, (s.towns?.length ?? 0) + 1, JSON.stringify(founded.events));
  same(playOn(founded.state, rules, world.view, 30), rules, world.view, "town and weather");
});
