/** What a window draws for moving goods (moveGoods.ts): the "too far" line, « Ton sac », what a school or a generator holds. */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { square, squares } from "../kit/goods.ts";
import { button, fold, note, title } from "../kit/pieces.ts";
import { destination, FAR, idsOf, receives, siteWants, tooFar, type Tries } from "./moveGoods.ts";

/** The one line of a window whose building is too far; its squares are dimmed by the style sheet. `go`: shows where it stands. */
export function farNote(s: GameState, rules: Rules, p: Placed, go?: () => void): HTMLElement[] {
  if (!receives(rules, p) || !p.built || !tooFar(s, rules, p.id)) return [];
  const line = note(FAR, "warn");
  line.className += " move-far";
  if (go) line.append(" ", button({ text: "Voir où c’est", mini: true, data: { go: "far" }, press: go }));
  return [line];
}

export interface BagRow {
  /** The others are unfolded. */
  open: boolean;
  flip(): void;
  /** Why this building refuses an item, in better words than the engine's. */
  why?(item: string): string;
  buttons?: HTMLElement[];
  /** A site is given by this. */
  give?(): void;
}

/** « Ton sac » at the foot of a tab that receives goods: what is useful here first and bright. Hidden beside the bag window. */
export function bagRow(s: GameState, rules: Rules, id: number, o: BagRow): HTMLElement[] {
  const ids = idsOf(s, id).filter((x) => receives(rules, s.placed.find((q) => q.id === x)!));
  if (!ids.length) return [];
  const tries: Tries = new Map(), list = [...new Set(s.inventory.slots.map((x) => x.id))].map((item) => {
    const to = destination(s, rules, ids, item, true, tries);
    return { item, to: to.id, n: count(s.inventory, item), why: o.why?.(item) ?? to.why };
  });
  if (!list.length && !o.buttons?.length) return [];
  const useful = list.filter((x) => !x.why), others = list.filter((x) => x.why), folded = others.length > 3;
  const one = ({ item, to, n, why }: (typeof list)[number]) => {
    const site = !why && siteWants(s, rules, to, item), name = nameOf(rules, item);
    return square({
      id: item, n, move: "bag", cls: why ? "off" : "", disabled: !!why,
      title: why ? `${name} (${n}) : ${why.startsWith(`${name} : `) ? why.slice(name.length + 3) : why}` : site ? `Donner ce qu'il manque : ${name} (${n})` : `Ranger ici : ${name} (${n})`,
      hint: site ? "" : undefined,
      data: site ? { part: String(to), give: item } : { part: String(to), deposit: item },
      press: site ? o.give : undefined,
    });
  };
  const shown = [...useful, ...(folded && !o.open ? [] : others)];
  return [h("div", { class: "bag-row ui-stack" },
    title("Ton sac", ...(o.buttons ?? [])),
    squares(shown.map(one), { least: 7 }),
    folded ? fold(o.open, `${others.length} autres objets du sac`, o.flip, h("span", { class: "ui-grow dim" }, `${others.length} autres`)) : null)];
}

/** The vials of a school and the fuel of a generator, to take back. */
export function inside(s: GameState, rules: Rules, id: number): HTMLElement[] {
  const list = idsOf(s, id).flatMap((x) => {
    const q = s.placed.find((p) => p.id === x), d = q?.built ? buildOf(rules, q.build) : undefined;
    return d?.school || d?.power?.fuel ? q!.input.filter((st) => st.n > 0).map((st) => ({ q: q!, st })) : [];
  });
  if (!list.length) return [];
  return [title("Dans le bâtiment"), squares(list.map(({ q, st }) =>
    square({ id: st.id, n: st.n, title: `Reprendre : ${nameOf(rules, st.id)} (${st.n})`, move: q.id, data: { part: String(q.id), take: st.id } })), { across: "line" })];
}
