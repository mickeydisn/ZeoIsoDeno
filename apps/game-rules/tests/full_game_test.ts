/**
 * The start of the game: from the wreck into age 2 with the player's actions only, on a land of the game and with the
 * rules of the game. The complete run is by hand, age by age: agent-tools/maire-equilibre/age_run.ts.
 *
 *   deno test -A apps/game-rules/tests/full_game_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { serialize } from "@iso-engine/game/saves/save.ts";
import type { Action } from "@iso-engine/game/types.ts";
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { replay } from "../tools/robot/proof.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { LAND, playRules } from "../../../libs/server/play/playRules.ts";

const rules = await playRules();
const world = realWorld(rules, undefined, undefined, LAND);

Deno.test("full game: from the wreck through age 1 and into age 2, nothing given", () => {
  const log: Action[] = [];
  const { rows, player } = playthrough(rules, world, { lastAge: 2, minutes: 25, log });
  assertEquals(player.s.age, 2);
  assert(rows[0].minutes < 20, `age 1 in ${rows[0].minutes} minutes`);
  assertEquals(serialize(replay(rules, world, log).state), serialize(player.s), "something was given");
});
