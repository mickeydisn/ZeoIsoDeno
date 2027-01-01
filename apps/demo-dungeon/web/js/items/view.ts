/// <reference lib="dom" />
/**
 * The one look of a thing of the games: the same badge, the same card and the same announcement in every game, in the menus
 * and in the documentation. Its picture is that of its name (shared/signs.ts), else the sign of its kind; its frame has the
 * colour of its kind. Nobody draws a weapon, a bonus or a tool another way.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { type KindId, KINDS, LINES } from "../docs/book.ts";
import { glyph } from "../ending.ts";
import { signEl } from "../shared/signs.ts";

/** One colour for each kind of thing. */
export const KIND_COLORS: Record<KindId, string> = {
  rule: "#ffc94a", loot: "#58d98a", weapon: "#8fb7ff", ward: "#c9ced6", bonus: "#7dff9a", tool: "#b98cff", foe: "#ff8a6a", boss: "#ff4d63", seal: "#ffb04a", danger: "#ff7a2e",
};
export interface Seen { kind: KindId; name: string; says?: string }

/** The square with its picture; `shut`: not won yet, one only sees its shape. */
export const itemBadge = ({ kind, name }: Seen, shut = false): HTMLElement =>
  h("i", { class: `item-badge of-${kind}${shut ? " shut" : ""}`, style: { "--kind": KIND_COLORS[kind] }, attrs: { role: "img", "aria-label": KINDS[kind].name } }, signEl(name) ?? glyph(KINDS[kind].sign));
/** The badge, the name, what it does; `under`: more lines (the building that carries it, the games it is in). */
export const itemCard = (item: Seen, shut = false, ...under: (Node | string | null)[]): HTMLElement =>
  h("div", { class: `item-card${shut ? " shut" : ""}`, style: { "--kind": KIND_COLORS[item.kind] } }, itemBadge(item, shut), h("div", {}, h("b", {}, item.name), item.says ? h("small", {}, item.says) : null, ...under));
/** What is told when one takes a thing, in any game: the badge, the name, what it does. It goes away by itself (CSS, 2.6 s). */
export function itemGot(item: Seen): HTMLElement {
  const el = h("div", { class: "item-got", style: { "--kind": KIND_COLORS[item.kind] }, attrs: { role: "status" } }, itemBadge(item), h("span", {}, h("b", {}, item.name), item.says ? h("small", {}, item.says) : null));
  return el.addEventListener("animationend", () => el.remove()), el;
}
/**
 * The one place where a thing taken is told, in every game: top centre, under the status bar, one at a time, never over a
 * button (items.css). `host`: the layer of the game.
 */
export function announce(host: HTMLElement, item: Seen): void {
  let spot = host.querySelector<HTMLElement>(":scope > .item-spot");
  if (!spot) host.append(spot = h("div", { class: "item-spot" }));
  spot.replaceChildren(itemGot(item));
}
/** A thing that holds, while it does: its badge, and what is left of it. */
export const itemHeld = (item: Seen, left?: string): HTMLElement => h("span", { class: "item-held", attrs: { title: item.name, "aria-label": item.name } }, itemBadge(item), ...(left ? [h("b", {}, left)] : []));
/** A thing by its name, as the book tells it; `kind` and `says`: when the book has none of that name, or says it another way here. */
export const seenNamed = (name: string, kind: KindId = "bonus", says?: string): Seen => {
  const line = LINES.find((l) => l.name === name);
  return { name, kind: line?.kind ?? kind, says: says ?? line?.uses[0].says };
};
