/** The bag of the 2D page: box lines, stacks, potions as stacks. */
import { assertEquals } from "@std/assert";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { drinkPotion, emptyBag, formatStacks, parseStacks, potionStock, readBag, takeStacks } from "../map/object/bag.ts";
import type { Potion } from "../core/types.ts";

const potion = (id: string, remainingUses: number) => ({ id, name: id, remainingUses }) as unknown as Potion;

Deno.test("parseStacks reads one thing per line", () => {
  const stacks = parseStacks("wood x 5\n  old key \n\nstone×3\nrope:2\nx 4\nnothing x 0");
  assertEquals(stacks, [{ id: "wood", n: 5 }, { id: "old key", n: 1 }, { id: "stone", n: 3 }, { id: "rope", n: 2 }]); // "x 4" alone has no name
  assertEquals(parseStacks(formatStacks(stacks.slice(0, 2))), stacks.slice(0, 2));
});

Deno.test("takeStacks fills the bag and leaves what does not fit", () => {
  const { bag, left } = takeStacks({ size: 1, slots: [] }, [{ id: "wood", n: 25 }, { id: "stone", n: 1 }]);
  assertEquals(count(bag, "wood"), 20);
  assertEquals(left, [{ id: "wood", n: 5 }, { id: "stone", n: 1 }]);
});

Deno.test("readBag: a broken save gives an empty bag", () => {
  assertEquals(readBag("nope"), emptyBag());
  assertEquals(readBag({ slots: [{ id: "wood", n: 2 }, { id: 3, n: 1 }, { id: "a", n: -1 }] }).slots, [{ id: "wood", n: 2 }]);
});

Deno.test("potions are stacks: drinking takes one use", () => {
  const potions = [potion("p", 2), potion("empty", 0)];
  assertEquals(potionStock(potions).slots, [{ id: "p", n: 2 }]);
  assertEquals(drinkPotion(potions, "p"), 1);
  assertEquals(drinkPotion(potions, "empty"), null);
});
