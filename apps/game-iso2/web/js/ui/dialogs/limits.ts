/// <reference lib="dom" />
/** How much is enough of each product of a workshop or post: set where its work is shown. */
import { limitSet, productLimits } from "@iso-engine/game/limits.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { STORE_STACK } from "@iso-engine/game/stacks.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { limitText } from "./growOrder.ts";
import type { Win } from "./win.ts";

/** The numbers − and + go through; past the last: no limit. */
const STEPS = [10, 20, STORE_STACK, 100, 200, 500];
export const lessLimit = (now: number | null): number | null => now === null ? 100 : STEPS.filter((n) => n < now).pop() ?? null;
export const moreLimit = (now: number | null): number | null => STEPS.find((n) => n > (now ?? Infinity)) ?? null;

/** What it makes, and what it no longer makes but was given a limit of its own (not the one it starts with): the other recipes have nothing to set. */
function shownLimits(v: Win, q: Placed) {
  const made = new Set(productLimits(v.s, v.rules, q).map((l) => l.item));
  return productLimits(v.s, v.rules, q, undefined, true).filter((l) => made.has(l.item) || (l.limit !== null && l.limit !== STORE_STACK));
}

const SAID = "S'arrêter quand il y en a assez";

/** One small group for each product, side by side on a line that wraps; nothing when there is none. */
export function limits(v: Win, q: Placed): HTMLElement[] {
  const list = shownLimits(v, q);
  if (!list.length) return [];
  return [h("div", { class: "i2-limits", title: SAID, attrs: { role: "group", "aria-label": SAID } }, h("small", {}, "Assez à"), ...list.map((l) => {
    const name = nameOf(v.rules, l.item), set = (n: number | null) => v.on.act({ type: "configure", id: q.id, set: limitSet(v.rules, q, l.item, n) });
    const step = (cls: string, text: string, said: string, to: number | null, off: boolean) =>
      h("button", { type: "button", class: cls, title: said, attrs: { "aria-label": said }, disabled: off, onclick: () => set(to) }, text);
    const said = `${name} : en réserve / limite, toucher pour écrire`;
    return h("span", { class: "i2-limit", dataset: { product: l.item } }, h("i", { class: "i2-pic-it", title: name, attrs: { role: "img", "aria-label": name }, style: { "background-image": `url(${iconUrl(l.item)})` } }),
      step("less", "−", `${name} : limite plus basse`, lessLimit(l.limit), l.limit !== null && l.limit <= STEPS[0]),
      h("button", { type: "button", class: `i2-grow-limit${l.enough ? " enough" : ""}`, title: said, attrs: { "aria-label": said }, dataset: { do: `limit:${l.item}` } }, limitText(l.have, l.limit)),
      step("more", "+", `${name} : limite plus haute`, moreLimit(l.limit), l.limit === null));
  }))];
}
