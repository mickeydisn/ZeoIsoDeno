/** The age of each item, worked out from the real rules (`itemAge`), and a storage's places by age. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { capacityByAge, itemAge } from "../sites/levels.ts";
import { checkRules } from "../rules.ts";
import type { Placed } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("item ages", async () => {
  const by: Record<number, string[]> = {};
  for (const i of rules.items) if (!i.tool) (by[itemAge(rules, i.id)] ??= []).push(i.id);
  for (const age of Object.keys(by)) console.log(age, by[+age].join(" "));
  assertEquals(["wood", "stone", "fiber", "rope", "tablet"].map((id) => itemAge(rules, id)), [1, 1, 1, 1, 1]);
  assertEquals(["plank", "iron_ingot", "brick", "copper_ingot"].map((id) => itemAge(rules, id)), [2, 2, 2, 3]);
  // never before the file that defines it, nor before it can be got
  assertEquals(["coal", "resin", "grain", "charcoal", "gravel", "flax", "nail", "bread"].map((id) => itemAge(rules, id)), [2, 2, 2, 2, 2, 1, 3, 2]);
  const said = checkRules({ ...JSON.parse(await readGameText()), items: rules.items.map((i) => i.id === "nail" ? { ...i, age: 1 } : i) }).rules;
  assertEquals(itemAge(said, "nail"), 1);
});

Deno.test("places by age: the base at the build's age, each unit at its own; none said, any item", () => {
  const def = { ...rules.builds.find((b) => b.id === "woodpile")!, capacity: 100, storeAge: 2 };
  const unit = (id: string, capacity: number, storeAge: number) => ({ id, gives: { capacity, storeAge } });
  const grows = { kinds: [unit("a", 40, 1), unit("b", 100, 2)] } as unknown as typeof def.grows;
  const p = { grow: { done: [{ kind: "a", n: 2 }, { kind: "b", n: 1 }] } } as unknown as Placed;
  assertEquals(capacityByAge({ ...def, grows }, p), [{ age: 1, places: 80 }, { age: 2, places: 200 }]);
  const plain = capacityByAge({ ...def, storeAge: undefined }, {} as Placed);
  assert(plain.length === 1 && plain[0].age === Infinity && plain[0].places === 100);
});
