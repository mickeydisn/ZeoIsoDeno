/** The tab "Objets": every item of the rules by age. */
import { inventory } from "../inventory/list.ts";
import type { Guide } from "../pages/guide.ts";
import { itemPic } from "../pages/ui.ts";
import { type ItemEntry, itemsOf, noMaker, noUse } from "./analysis.ts";

const made = new WeakMap<Guide, ItemEntry[]>();
export const entriesOf = (g: Guide): ItemEntry[] => made.get(g) ?? made.set(g, itemsOf(g.rules, g.itemAge)).get(g)!;

export function itemList(g: Guide): Node {
  const all = [...entriesOf(g)].sort((a, b) => a.age - b.age || a.name.localeCompare(b.name, "fr"));
  return inventory(g, all.map((e) => ({
    id: `obj:${e.id}`,
    name: e.name,
    group: g.ages.includes(e.age) ? `Âge ${e.age}` : "Ailleurs",
    age: e.age,
    pic: () => itemPic(g, e.id),
    flags: [...noMaker(e) ? ["sans fabricant"] : [], ...noUse(e) ? ["sans usage"] : []],
  })), ["objet", "objets"], ["sans fabricant", "sans usage"]);
}
