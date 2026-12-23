/**
 * What the engine asks for by itself (paths, stations, trains) is a thing of the REAL rules, and one
 * the player can get: made by a recipe or found, not a word left from an old set of rules.
 *
 *   deno test -A apps/game-rules/tests/real_costs_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { TRAIN_COSTS } from "@iso-engine/game/trainActions.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

Deno.test("real costs: paths and trains ask for things that exist", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const known = new Set(rules.items.map((i) => i.id));
  const asked = [
    ...Object.entries(rules.settings.pathKinds).flatMap(([kind, d]) => [...(d.item ? [d.item] : []), ...(d.also ?? []).map((x) => x.id)].map((id) => `${kind}: ${id}`)),
    ...Object.entries(TRAIN_COSTS).flatMap(([what, cost]) => cost.map((x) => `${what}: ${x.id}`)),
  ];
  assert(asked.length > 8, asked.join(", "));
  assertEquals(asked.filter((a) => !known.has(a.split(": ")[1])), []);
});
