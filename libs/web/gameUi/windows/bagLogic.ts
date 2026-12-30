/**
 * Les petits calculs de la fenêtre du sac (touche E), sans page : ranger le sac, classer les fabrications
 * en onglets, dire à quoi sert un objet, combien prendre ou déposer en un clic.
 */
import { add, count } from "@iso-engine/game/goods/inventory.ts";
import type { GameState, Inventory, Recipe, Rules, Stack } from "@iso-engine/game/types.ts";

export type Tab = "tools" | "matter" | "know";
export const TABS: readonly Tab[] = ["tools", "matter", "know"];

/** Les objets de savoir : ce qu'on grave. Les recherches sont aussi dans l'onglet Savoir. */
const KNOWLEDGE = new Set(["tablet"]);

/** L'onglet d'une fabrication : un outil, du savoir, ou une matière. */
export function tabOf(rec: Recipe, rules: Rules): Tab {
  if (rules.items.find((i) => i.id === rec.out.id)?.tool) return "tools";
  return KNOWLEDGE.has(rec.out.id) ? "know" : "matter";
}

/** Le sac rangé : les piles du même objet réunies et pleines, dans l'ordre du fichier de règles. */
export function sortBag(inv: Inventory, rules: Rules): Inventory {
  const total = new Map<string, number>();
  for (const s of inv.slots) total.set(s.id, (total.get(s.id) ?? 0) + s.n);
  const order = [...rules.items.map((i) => i.id).filter((id) => total.has(id)), ...[...total.keys()].filter((id) => !rules.items.some((i) => i.id === id))];
  let out: Inventory = { size: inv.size, slots: [] };
  for (const id of order) out = add(out, rules.items, id, total.get(id)!).inv;
  return out;
}

/** À quoi sert un objet : le texte `item_use_<id>` des règles, sinon le texte commun. */
export function useCode(rules: Rules, item: string): string {
  return `item_use_${item}` in rules.texts ? `item_use_${item}` : "item_use_default";
}

/** Combien un clic déplace : une pile, ou, avec Maj, tout ce qu'il y a de ce type. */
export function clickAmount(rules: Rules, item: string, available: number, shift: boolean): number {
  if (shift) return available;
  const pile = rules.items.find((i) => i.id === item)?.stack ?? 1;
  return Math.min(pile, available);
}

/** What a shift click makes. */
export const CRAFT_MANY = 5;

/** How many times a recipe can be made with what the bag holds. */
export const canMake = (s: GameState, list: Stack[]): number => list.length ? Math.min(...list.map((x) => Math.floor(count(s.inventory, x.id) / x.n))) : 0;
