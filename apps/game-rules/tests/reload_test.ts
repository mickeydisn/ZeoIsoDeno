/**
 * A save read back is the same game: at many moments of the robot's games on the REAL rules,
 * `parse(serialize(s))` equals `s`, and playing on from both gives the same state.
 *
 *   deno test -A apps/game-rules/tests/reload_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { GameState, Rules, WorldView } from "@iso-engine/game/types.ts";
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { LAND, playRules } from "../../../libs/server/play/playRules.ts";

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
});
