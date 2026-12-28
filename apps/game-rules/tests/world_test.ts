/** The World entries of the real rules files: relics and villages. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

Deno.test("real rules: 8 relics, 4 villages of 4 lands; no piece of the capsule to find", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  assert(rules.relics!.length >= 8 && rules.neighbours!.length >= 4);
  assert(new Set(rules.neighbours!.map((n) => n.biome)).size >= 4);
  assertEquals(rules.parts ?? [], []);
});
