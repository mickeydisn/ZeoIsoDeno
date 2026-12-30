import { assert, assertEquals } from "@std/assert";
import { add, canAdd, canPay, count, emptyInventory, missing, pay, remove, resize, room } from "../goods/inventory.ts";
import { rules } from "./helpers.ts";

const items = rules.items;

Deno.test("inventory: add fills a pile, then the next slot, and the old bag is untouched", () => {
  const bag = emptyInventory(3);
  const a = add(bag, items, "wood", 25);
  assertEquals(a.left, 0);
  assertEquals(a.inv.slots, [{ id: "wood", n: 20 }, { id: "wood", n: 5 }]);
  assertEquals(bag.slots, []); // never changed
  assertEquals(count(a.inv, "wood"), 25);
});

Deno.test("inventory: a full bag keeps what does not fit and says how much", () => {
  let bag = emptyInventory(2);
  bag = add(bag, items, "wood", 40).inv; // 2 piles of 20: full
  const r = add(bag, items, "wood", 3);
  assertEquals(r.left, 3);
  assertEquals(count(r.inv, "wood"), 40);
  assertEquals(add(bag, items, "stone", 1).left, 1); // no free slot for another item
  assertEquals(room(bag, items, "wood"), 0);
  assertEquals(room(emptyInventory(2), items, "wood"), 40);
});

Deno.test("inventory: pay takes the cost, or nothing when something is missing", () => {
  const bag = add(emptyInventory(4), items, "wood", 5).inv;
  assertEquals(pay(bag, [{ id: "wood", n: 6 }]), null);
  assertEquals(missing(bag, [{ id: "wood", n: 2 }, { id: "stone", n: 1 }]), { id: "stone", need: 1, have: 0 });
  assert(canPay(bag, [{ id: "wood", n: 5 }]));
  const paid = pay(bag, [{ id: "wood", n: 5 }])!;
  assertEquals(paid.slots, []); // an empty pile frees its slot
  assertEquals(count(bag, "wood"), 5);
});

Deno.test("inventory: remove takes small piles first and frees slots", () => {
  let bag = add(emptyInventory(4), items, "wood", 25).inv; // 20 + 5
  bag = remove(bag, "wood", 7)!;
  assertEquals(bag.slots, [{ id: "wood", n: 18 }]);
  assertEquals(remove(bag, "wood", 99), null);
});

Deno.test("inventory: canAdd checks all stacks together; resize never drops what is held", () => {
  const bag = add(emptyInventory(2), items, "wood", 20).inv;
  assert(canAdd(bag, items, [{ id: "stone", n: 20 }]));
  assert(!canAdd(bag, items, [{ id: "stone", n: 20 }, { id: "fiber", n: 1 }]));
  assertEquals(resize(bag, 16).size, 16);
  assertEquals(resize(bag, 0).size, 1);
});
