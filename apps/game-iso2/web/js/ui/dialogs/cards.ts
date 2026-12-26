/// <reference lib="dom" />
/** What can be built, improved or taken down, as cards: a picture, a name, prices in pictures, or why not. */
import { h } from "../../../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { icon } from "../icons.ts";
import type { Line } from "../../../../../../libs/web/gameUi/build/gains.ts";

export interface Card {
  name: string;
  picture: HTMLElement;
  /** The age it comes from. */
  age?: number;
  /** How many stand. */
  count?: number;
  /** What it does. */
  note?: string;
  /** What is won and lost: four are shown, the others said on hover. */
  lines?: Line[];
  /** The price, or what is given back: at the bottom, apart. */
  cost?: HTMLElement | null;
  /** Why not, or what to know. */
  reason?: string;
  locked?: boolean;
  cls?: string;
  title?: string;
  disabled?: boolean;
  data?: Record<string, string>;
  press?(): void;
}

const SHOWN = 4;

const gain = (l: Line) => h("small", { class: `i2-delta${l.down ? " down" : ""}` }, l.text,
  l.item ? h("i", { style: { "background-image": `url(${iconUrl(l.item)})` } }) : null);

export function card(o: Card): HTMLElement {
  const lines = o.lines ?? [], rest = lines.slice(SHOWN).map((l) => l.text);
  return h("button", { type: "button", class: `i2-pick ${o.cls ?? ""}`.trim(), title: [o.title ?? o.name, ...rest].join("\n"), disabled: !!o.disabled, dataset: o.data ?? {}, ...(o.press ? { onclick: o.press } : {}) },
    h("span", { class: "art" }, o.locked ? icon("lock") : o.picture),
    o.age ? h("span", { class: "i2-age" }, `Âge ${o.age}`) : null,
    h("b", {}, o.name, o.count ? h("em", {}, ` ×${o.count}`) : null),
    o.note ? h("small", {}, o.note) : null,
    lines.length ? h("span", { class: "i2-deltas" }, ...lines.slice(0, SHOWN).map(gain)) : null,
    o.reason ? h("small", { class: "why" }, o.reason) : null,
    o.cost ? h("span", { class: "i2-cost" }, o.cost) : null);
}

export const cards = (list: HTMLElement[]): HTMLElement => h("div", { class: "i2-picks" }, ...list);

/** Prices in pictures. `s`: what the bag lacks is red. `text`: said before. */
export function prices(rules: Rules, list: Stack[], s?: GameState, text = ""): HTMLElement | null {
  if (!list.length) return text ? null : h("span", { class: "i2-prices" }, "Gratuit");
  return h("span", { class: "i2-prices" }, text ? h("span", {}, text) : null, ...list.map((c) => {
    const have = s ? count(s.inventory, c.id) : c.n;
    const said = s ? `${nameOf(rules, c.id)} : ${have} sur ${c.n}` : `${c.n} ${nameOf(rules, c.id)}`;
    return h("span", { class: have < c.n ? "no" : "", title: said, attrs: { role: "img", "aria-label": said } }, h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }), String(c.n));
  }));
}
