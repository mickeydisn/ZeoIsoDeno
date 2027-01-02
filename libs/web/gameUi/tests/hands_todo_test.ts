/** The to-do line in front of a workshop that makes what is waited for: something to do, in a game where the hands help. */
import { assertEquals } from "@std/assert";
import { withHandHelp } from "@iso-engine/game/work/handHelp.ts";
import { arbreRules, harness } from "../../../engine/game/tests/arbre.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { todoOf } from "../messages/todo.ts";

const base = arbreRules((raw) => {
  raw.objectives = [{ id: "m", line: "minute", text: "Des planches.", when: { type: "produced", item: "plank", n: 500 } }];
  raw.recipes = raw.recipes.filter((r: { out: { id: string } }) => r.out.id !== "plank");
}), rules = withHandHelp(base);

const camp = harness(base).hamlet([["pile", "woodpile", 14], ["shop", "carpenter", 6]], { wood: 40 });
/** The line with the workshop as `change` leaves it. */
function line(r: Rules, change: Partial<Placed>, bag = true): string {
  const s: GameState = structuredClone(camp.s), shop = s.placed.find((p) => p.id === camp.id.shop)!;
  Object.assign(shop, { input: [], store: [], cycle: undefined, conf: undefined }, change);
  if (!bag) s.placed.find((p) => p.id === camp.id.pile)!.store = [{ id: "wood", n: 40 }], s.inventory.slots = [];
  return todoOf(s, r, () => "").line.split(" : ")[0];
}

Deno.test("switch it on, pour, carry, help; another game says to wait", () => {
  assertEquals(line(rules, { conf: { off: true } }), "Rallume");
  assertEquals(line(rules, {}), "Verse");
  assertEquals(line(rules, {}, false), "Porte");
  assertEquals(line(rules, { cycle: 1 }), "Aide");
  assertEquals(line(base, { cycle: 1 }), "Attends");
});
