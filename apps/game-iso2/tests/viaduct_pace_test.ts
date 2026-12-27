/**
 * The trains' bonus on the great viaduct does not change how long age 7 lasts: the games kept by the robot at
 * that age have no rail nor train, and nothing they are asked waits for a train.
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

const real = isoRules(checkRules(JSON.parse(await readGameText())).rules);
const rules: Rules = { ...real, settings: { ...real.settings, townTransport: true } };
const still: Rules = { ...rules, settings: { ...rules.settings, viaduct: { ...rules.settings.viaduct!, trains: 0 } } };

async function kept(age: number): Promise<GameState> {
  const file = await Deno.open(new URL(`../../game-rules/tests/checkpoints/age${age}.json.gz`, import.meta.url));
  const { save } = await new Response(file.readable.pipeThrough(new DecompressionStream("gzip"))).json();
  return parse(save).state!;
}
const minute = (s: GameState, of: Rules): string => {
  for (let i = 0; i < 120; i++) s = reduce(s, { type: "tick", dt: 0.5 }, of).state;
  return serialize(s);
};

Deno.test("age 7 goes at the same pace with and without the trains' bonus", async () => {
  const s = await kept(7);
  assert(!s.rail?.trains.length && !Object.values(s.paths).includes("rail"));
  assertEquals(minute(structuredClone(s), rules), minute(structuredClone(s), still));
});
