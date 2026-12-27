/** The World entries of the real rules files: parts, relics, villages, and no dead end. */
import { assert } from "@std/assert";
import { originsOf } from "@iso-engine/game/origin.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

Deno.test("real rules: the parts can all be found and repaired; 8 relics, 4 villages of 4 lands", async () => {
  const { rules: real } = checkRules(JSON.parse(await readGameText()));
const rules = { ...real, settings: { ...real.settings, townTransport: true } };
  const have = originsOf(rules);
  assert(rules.parts!.length >= 4 && rules.relics!.length >= 8 && rules.neighbours!.length >= 4);
  assert(new Set(rules.neighbours!.map((n) => n.biome)).size >= 4);
  for (const p of rules.parts!) assert(have.has(p.fixed), p.id);
});
