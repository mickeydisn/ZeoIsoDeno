/// <reference lib="dom" />
/** Goods: a square with its picture and its count, as in a bag; and prices, green when the bag holds them, dimmed with held/asked when not. */
import { h } from "../../dom.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../itemIcons.ts";
import { picture } from "./icons.ts";
import { cls } from "./pieces.ts";

export const itemPicture = (id: string): HTMLElement => picture(iconUrl(id));

export interface Square {
  id: string;
  /** Said to who cannot see the picture, and on hover. */
  title: string;
  n?: number | string;
  /** Top left. */
  badge?: string;
  on?: boolean;
  /** off (grey), yes (taken), short (not enough: dimmed), down (the stock falls). */
  cls?: string;
  disabled?: boolean;
  data?: Record<string, string>;
  press?(e: MouseEvent): void;
  /** Where its good is moved from by the mouse (windows/moveGoods.ts); its id is the good. */
  move?: "bag" | number;
  /** Where it shows the good: it flashes when some arrives there. */
  holds?: "bag" | number;
  /** The gestures, said on hover. */
  hint?: string;
}

export const HINT = "Clic : une pile · Maj : tout · Clic droit : un";

/** What has just been given to a place, "to|item" and until when. */
const moved = new Map<string, number>();
const FLASH_MS = 700;
export const markMoved = (to: "bag" | number, item: string): void => void moved.set(`${to}|${item}`, Date.now() + FLASH_MS);

/** A button when it does something (`press`, `data`), else a picture. */
export function square(o: Square): HTMLElement {
  const live = !!(o.press || o.data);
  const at = o.holds ?? o.move, got = at !== undefined && (moved.get(`${at}|${o.id}`) ?? 0) > Date.now();
  const hint = o.hint ?? (o.move !== undefined && !o.disabled ? HINT : "");
  return h(live ? "button" : "span", {
    ...(live ? { type: "button", disabled: !!o.disabled } : {}),
    class: cls("ui-sq", o.cls, o.on && "on", got && "ui-got"),
    title: hint ? `${o.title}\n${hint}` : o.title,
    attrs: { "aria-label": o.title, ...(live ? {} : { role: "img" }), ...(live && o.on !== undefined ? { "aria-pressed": String(o.on) } : {}) },
    dataset: { ...o.data, ...(o.move === undefined ? {} : { mfrom: String(o.move), mitem: o.id }) },
    ...(o.press ? { onclick: o.press } : {}),
  }, h("i", { style: { "background-image": `url(${iconUrl(o.id)})` } }), o.badge ? h("em", {}, o.badge) : null, o.n === undefined ? null : h("b", {}, String(o.n)));
}

/** The squares, then empty ones up to `least`. `across`: how many on a line; "line": one after the other, at their own size. */
export function squares(list: HTMLElement[], o: { least?: number; across?: number | "line" } = {}): HTMLElement {
  const empty = Array.from({ length: Math.max(0, (o.least ?? 0) - list.length) }, () => h("span", { class: "ui-sq empty" }));
  return h("div", { class: cls("ui-goods", o.across === "line" ? "line" : o.across !== undefined && "fixed"), style: typeof o.across === "number" ? { "--n": String(o.across) } : {} }, ...list, ...empty);
}

export interface PriceOptions {
  /** Whose bag is looked at; without it the numbers have no colour. */
  s?: GameState;
  /** What is owned, when it is not the bag. */
  have?(id: string): number;
  /** Said before. */
  text?: string;
  /** The most kinds shown, what is missing first; the others are counted. */
  most?: number;
}

export function price(rules: Rules, cost: Stack[], o: PriceOptions = {}): HTMLElement {
  if (!cost.length) return h("span", { class: "ui-price ok" }, "Gratuit");
  const owned = o.have ?? (o.s ? (id: string) => count(o.s!.inventory, id) : null), short = (c: Stack) => !!owned && owned(c.id) < c.n;
  const list = o.most && cost.length > o.most ? [...cost].sort((a, b) => Number(short(b)) - Number(short(a))).slice(0, o.most - 1) : cost;
  return h("span", { class: "ui-price" }, o.text ? h("span", {}, o.text) : null, ...list.map((c) => {
    const said = `${nameOf(rules, c.id)} : ${owned ? `${owned(c.id)} sur ` : ""}${c.n}`;
    return h("span", { class: !owned ? "" : short(c) ? "short" : "ok", title: said, attrs: { role: "img", "aria-label": said } }, itemPicture(c.id), short(c) ? `${owned!(c.id)}/${c.n}` : String(c.n));
  }), list.length < cost.length ? h("span", {}, `+${cost.length - list.length}`) : null);
}

/** "Il manque 4 Bois, 2 Pierre", or "". */
export function missing(s: GameState, rules: Rules, cost: Stack[]): string {
  const list = cost.map((c) => ({ id: c.id, n: c.n - count(s.inventory, c.id) })).filter((c) => c.n > 0);
  return list.length ? `Il manque ${list.map((c) => `${c.n} ${wordOf(rules, c.id)}`).join(", ")}` : "";
}
