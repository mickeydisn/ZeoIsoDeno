/** La manufacture (grow_craft3): what its research asks, and the houses of age 3 grouped the same way. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { checkRules } from "../rules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id)!;

Deno.test("the manufacture holds the researches of the workshops it works as, and asks for none", () => {
  const u = unlock("manufacture");
  const kinds = rules.builds.find((b) => b.id === "grow_craft3")!.grows!.kinds;
  assertEquals(u.needsBuilds, undefined);
  assertEquals(u.effects.builds, ["grow_craft3"]);
  const opener = (b: string) => rules.unlocks.find((x) => x.effects.builds?.includes(b))!.id;
  // its trades: the water wheel and the alchemist are bonus blocks, not workshops
  assertEquals(u.group, kinds.flatMap((k) => k.gives?.work && !k.role ? [opener(k.gives.work.build)] : []));
});

Deno.test("what opens no workshop of the manufacture stays outside it", () => {
  assertEquals(unlock("cuivre").effects.builds, ["coppermine"]);
  assertEquals(unlock("cueillette_ble").effects.builds, ["grainpicker"]);
});

Deno.test("each house of age 3 groups its improvements", () => {
  // what they need is outside their frame: the houses of age 2, and the beams
  assertEquals([unlock("pan_de_bois").needs, unlock("pan_de_bois").group], [["charpente", "poutres"], ["colombages"]]);
  assertEquals([unlock("maconnerie").needs, unlock("maconnerie").group], [["charpente", "grand_scriptorium"], ["entrepot"]]);
});
