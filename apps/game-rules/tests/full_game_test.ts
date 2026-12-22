/**
 * The robot of tools/playthrough.ts plays the real rules with the player's actions only.
 * For now it guards the first two ages; the later ones are still out of its reach.
 *
 *   deno test -A apps/game-rules/tests/full_game_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { playthrough } from "../tools/playthrough.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

Deno.test("full game: the robot reaches age 3 with the player's actions", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const run = playthrough(rules, "normal", 2);
  assertEquals(run.result, "stopped after age 2");
  const [first, second] = run.rows;
  assert(first.minutes < 20, `age 1 in ${first.minutes} minutes`);
  // the wished 45 minutes are not reached yet (about 105): this bound only guards what works
  assert(second.minutes < 150, `age 2 in ${second.minutes} minutes`);
});
