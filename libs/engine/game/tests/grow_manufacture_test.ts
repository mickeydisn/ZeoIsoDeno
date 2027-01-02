/** La manufacture (grow_craft3): the researches its group holds are those of its trades. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { checkRules } from "../rules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id)!;

Deno.test("the manufacture holds the researches of the workshops it works as", () => {
  const u = unlock("manufacture");
  const kinds = rules.builds.find((b) => b.id === "grow_craft3")!.grows!.kinds;
  const opener = (b: string) => rules.unlocks.find((x) => x.effects.builds?.includes(b))!.id;
  // its trades: the water wheel and the alchemist are bonus blocks, not workshops
  assertEquals(u.group, kinds.flatMap((k) => k.gives?.work && !k.role ? [opener(k.gives.work.build)] : []));
});
