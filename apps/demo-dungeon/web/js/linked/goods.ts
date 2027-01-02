/// <reference lib="dom" />
/** The goods of « La Grande Carte » as the pictures the ISO game has of them, each with how many. The pictures come once, from `api/foundry.json`. */
import { h } from "../../../../../libs/web/dom.ts";
import { type Good, GOOD_ITEMS } from "./core.ts";

let icons: Promise<Record<string, { icon?: string }>> | undefined;
const items = () => icons ??= fetch(new URL("api/foundry.json", document.baseURI)).then((r) => r.json()).then((p) => p.book.items).catch(() => (icons = undefined, {}));

/** A good, its number and, `named`, its name under it. With no picture to be had, its name is written. */
export function goodChip(good: Good | "science", many: number, named = false): HTMLElement {
  const look = h("span", { class: "pic" }, good === "science" ? "🔬" : ""), name = h("small", { hidden: !named }, good);
  if (good !== "science") void items().then((all) => {
    const src = all[GOOD_ITEMS[good]]?.icon;
    src ? look.append(h("img", { src, alt: "", draggable: false })) : (look.remove(), name.hidden = false);
  });
  return h("i", { class: named ? "named" : "", title: good, attrs: { role: "img", "aria-label": `${many} ${good}` } }, look, h("b", {}, `×${many}`), name);
}
