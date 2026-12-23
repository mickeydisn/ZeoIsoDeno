/**
 * The whole game, a slice of each age: from the games the robot kept at the start of the ages
 * (tests/checkpoints/), it plays on with the player's actions only, on the real map and the real rules.
 * The complete run is by hand: tools/whole_game.ts.
 *
 *   deno test -A apps/game-rules/tests/full_game_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse } from "@iso-engine/game/save.ts";
import type { Action } from "@iso-engine/game/types.ts";
import { playthrough } from "../tools/playthrough.ts";
import { sameGame } from "../tools/robot/proof.ts";
import { keptGames, recall } from "../tools/robot/checkpoints.ts";
import { realWorld } from "../tools/robot/world.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const world = realWorld(rules);
/** Minutes of game played in each age. */
const SLICE = 3;

Deno.test("full game: from the wreck through ages 1 and 2, nothing given (about 40 s)", () => {
  const log: Action[] = [];
  const { rows, player } = playthrough(rules, world, { lastAge: 2, log });
  assertEquals(player.s.age, 3);
  assert(rows[0].minutes < 20, `age 1 in ${rows[0].minutes} minutes`);
  assert(rows[1].minutes > rows[0].minutes && rows[1].minutes < 150, `age 2 in ${rows[1].minutes} minutes`);
  assert(sameGame(rules, world, log, player.s), "the actions played again give another game: something was given");
});

Deno.test("full game: the kept games are there (without them, no age after the first is tested)", () => {
  assertEquals(keptGames(new URL("./no_such_folder/", import.meta.url)), []);
  assert(keptGames().length > 0, "NO KEPT GAME in apps/game-rules/tests/checkpoints/: run `deno task game:play normal 9 1 keep` and commit them.");
});

for (const name of keptGames().filter((n) => n.startsWith("age"))) {
  Deno.test(`full game: ${name}, ${SLICE} minutes from the kept game: the village works, makes things and loses nobody`, () => {
    const from = recall(rules, name);
    const before = parse(from.save).state!;
    const { player, result } = playthrough(rules, world, { from, minutes: SLICE });
    const made = (s: typeof before) => Object.values(s.stats.produced).reduce((n, x) => n + x, 0);
    assert(!result.startsWith("stuck"), result);
    assert(player.s.citizens.length >= before.citizens.length, "people left");
    assert(made(player.s) > made(before) + 20, `${made(player.s) - made(before)} pieces made`);
    assert(player.s.age > before.age || player.s.placed.length !== before.placed.length || player.s.unlocks.length > before.unlocks.length || player.s.research, "nothing moved");
  });
}

if (keptGames().includes("launch")) {
  Deno.test("full game: the last minutes, up to the rocket that leaves", () => {
    const { result } = playthrough(rules, world, { from: recall(rules, "launch"), minutes: 12 });
    assertEquals(result, "launched");
  });
}
