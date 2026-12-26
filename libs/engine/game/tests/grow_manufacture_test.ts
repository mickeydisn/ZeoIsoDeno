/** La manufacture (grow_craft3): what its research asks, and the houses of age 3 grouped the same way. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { boxOf } from "../../../web/gameUi/researchTree.ts";
import { checkRules } from "../rules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id)!;
const framed = (id: string) => boxOf(rules, unlock(id))!.parts.map((p) => p.gate?.id);

Deno.test("the manufacture asks for the five workshops it works as", () => {
  const u = unlock("manufacture");
  const kinds = rules.builds.find((b) => b.id === "grow_craft3")!.grows!.kinds;
  assertEquals(u.needsBuilds, kinds.flatMap((k) => k.gives?.work?.build ?? []));
  assertEquals(u.effects.builds, ["grow_craft3"]);
  assertEquals(framed("manufacture"), ["four_cuivre", "ecritoire", "forge_clous", "forge_clous", "pain"]);
});

Deno.test("what opens no workshop of the manufacture stays outside it", () => {
  assertEquals(unlock("cuivre").effects.builds, ["coppermine"]);
  assertEquals(unlock("cueillette_ble").effects.builds, ["grainpicker"]);
});

Deno.test("each house of age 3 groups its improvements", () => {
  // what they need is outside their frame: the houses of age 2, and the beams of the forge
  assertEquals([unlock("pan_de_bois").needs, unlock("pan_de_bois").group], [["charpente", "forge_clous"], ["colombages", "batisseurs", "route_pavee", "plan_quartier"]]);
  assertEquals([unlock("maconnerie").needs, unlock("maconnerie").group], [["charpente"], ["entrepot", "charrette", "pont_pierre", "grand_sac"]]);
});
