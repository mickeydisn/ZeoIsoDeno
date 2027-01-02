/**
 * The bag of the 2D page, on the inventory model of the game rules (libs/engine/game/goods/inventory.ts):
 * what the boxes of the map give, and the potions seen as stacks (one per potion, its uses).
 * Pure: every function returns a new value.
 */
import { add, count, emptyInventory, remove } from "@iso-engine/game/goods/inventory.ts";
import type { Inventory, Stack } from "@iso-engine/game/types.ts";
import type { Potion } from "../../core/types.ts";

export type { Inventory, Stack };

export const BAG_SIZE = 24;
const PILE_MAX = 999;

export const emptyBag = (): Inventory => emptyInventory(BAG_SIZE);

/** "wood x 5" per line (a name alone is 1). Bad or empty lines are dropped. */
export function parseStacks(text: string): Stack[] {
  const stacks: Stack[] = [];
  for (const line of text.split("\n")) {
    const m = line.trim().match(/^(.*?)(?:\s*[x×*:]\s*(\d+))?$/i);
    const id = m?.[1].trim();
    const n = m?.[2] === undefined ? 1 : Math.min(PILE_MAX, Number(m[2]));
    if (id && n > 0) stacks.push({ id: id.slice(0, 40), n });
  }
  return stacks;
}

export const formatStacks = (stacks: readonly Stack[] = []): string => stacks.map((s) => `${s.id} x ${s.n}`).join("\n");

/** Put stacks in the bag. `left` is what did not fit (it stays in the box). */
export function takeStacks(bag: Inventory, stacks: readonly Stack[]): { bag: Inventory; left: Stack[] } {
  let inv = bag;
  const left: Stack[] = [];
  for (const s of stacks) {
    const r = add(inv, [], s.id, s.n);
    inv = r.inv;
    if (r.left > 0) left.push({ id: s.id, n: r.left });
  }
  return { bag: inv, left };
}

/** A bag read from the page's storage: anything wrong gives an empty bag. */
export function readBag(value: unknown): Inventory {
  const slots = (value as Partial<Inventory> | null)?.slots;
  if (!Array.isArray(slots)) return emptyBag();
  const good = slots.filter((s) => typeof s?.id === "string" && Number.isInteger(s?.n) && s.n > 0);
  return takeStacks(emptyBag(), good).bag;
}

/** The potions as an inventory: one slot per potion, its uses left. */
export function potionStock(potions: readonly Potion[]): Inventory {
  return { size: potions.length, slots: potions.filter((p) => p.remainingUses > 0).map((p) => ({ id: p.id, n: p.remainingUses })) };
}

/** Uses one dose: the uses left after it, or null when there is none. */
export function drinkPotion(potions: readonly Potion[], id: string): number | null {
  const after = remove(potionStock(potions), id, 1);
  return after ? count(after, id) : null;
}
