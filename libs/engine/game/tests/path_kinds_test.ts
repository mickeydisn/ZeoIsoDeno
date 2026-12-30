/**
 * The kinds of path are written twice: in the code (roads.ts, the defaults before and without the rules files) and in
 * the age files of iso-config/game-rules, which the game uses. They must not drift further apart.
 */
import { assertEquals } from "@std/assert";
import { PATH_KINDS } from "../roads.ts";
import { checkRules } from "../rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";

/** Where the two differ today (the files win in the game). Empty it when one side is chosen; never add to it. */
const KNOWN = [
  "rail.item: code iron_ingot, rules rail",
  "belt.item: code iron_ingot, rules plastic",
  "belt.age: code 5, rules 7",
];

Deno.test("path kinds: the code and the rules files say the same, but for the known differences", async () => {
  const { pathKinds } = checkRules(JSON.parse(await readGameText())).rules.settings;
  const found: string[] = [];
  for (const kind of new Set([...Object.keys(PATH_KINDS), ...Object.keys(pathKinds)])) {
    const code = PATH_KINDS[kind as keyof typeof PATH_KINDS], rules = pathKinds[kind as keyof typeof PATH_KINDS];
    if (!code || !rules) {
      found.push(`${kind}: only in the ${code ? "code" : "rules"}`);
      continue;
    }
    // names and researches are the files' own: the code holds what a tile does and costs
    for (const key of ["speed", "item", "n", "also", "age", "load", "cap"] as const) {
      const a = JSON.stringify(code[key]), b = JSON.stringify(rules[key]);
      if (a !== b) found.push(`${kind}.${key}: code ${code[key]}, rules ${rules[key]}`);
    }
  }
  assertEquals(found.sort(), [...KNOWN].sort());
});
