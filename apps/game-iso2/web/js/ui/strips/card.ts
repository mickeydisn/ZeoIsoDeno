/// <reference lib="dom" />
/** The pieces the strips are made of: one card (picture, name, one line), its price, its reason when it is closed. */
import { h } from "../../../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { icon, type IconName, picture } from "../icons.ts";

export interface CardOptions {
  id: string;
  name: string;
  picture: HTMLElement;
  /** Under the name. */
  under?: HTMLElement | string | null;
  title?: string;
  on?: boolean;
  /** Not payable yet: the card stays usable, its price says what is missing. */
  poor?: boolean;
  /** Closed, and why. */
  closed?: string;
  press?(): void;
}

export function card(o: CardOptions): HTMLElement {
  const under = typeof o.under === "string" ? h("span", { class: "i2-card-line" }, o.under) : o.under;
  return h("button", {
    type: "button",
    class: `i2-card${o.on ? " on" : ""}${o.poor ? " poor" : ""}${o.closed ? " closed" : ""}`,
    dataset: { card: o.id },
    attrs: { title: o.closed ? `${o.name} : ${o.closed}` : o.title ?? o.name, "aria-pressed": String(!!o.on), ...(o.closed || !o.press ? { "aria-disabled": "true" } : {}) },
    onclick: () => !o.closed && o.press?.(),
  }, o.picture, h("b", {}, o.name), o.closed ? h("span", { class: "i2-card-line why" }, icon("lock"), h("span", {}, o.closed)) : under ?? null);
}

/** The kinds shown in one price: more would not fit in a card (the title says them all). */
const MAX_KINDS = 4;

/** What it costs: each price green when the bag has it, red with what is missing. */
export function price(s: GameState, rules: Rules, cost: Stack[]): HTMLElement {
  if (!cost.length) return h("span", { class: "i2-price free" }, "Gratuit");
  // what is missing first: it is what the player looks for
  const short = (c: Stack) => count(s.inventory, c.id) < c.n;
  const list = cost.length > MAX_KINDS ? [...cost].sort((a, b) => Number(short(b)) - Number(short(a))).slice(0, MAX_KINDS - 1) : cost;
  return h("span", { class: "i2-price" }, ...list.map((c) => {
    const have = count(s.inventory, c.id), ok = have >= c.n;
    return h("span", { class: ok ? "ok" : "no", attrs: { title: `${nameOf(rules, c.id)} : ${have} sur ${c.n}` } }, picture(iconUrl(c.id)), h("em", {}, c.n));
  }), list.length < cost.length ? h("em", {}, `+${cost.length - list.length}`) : null);
}

/** "Il manque 4 Bois, 2 Pierre", or "". */
export function missing(s: GameState, rules: Rules, cost: Stack[]): string {
  const list = cost.map((c) => ({ id: c.id, n: c.n - count(s.inventory, c.id) })).filter((c) => c.n > 0);
  return list.length ? `Il manque ${list.map((c) => `${c.n} ${wordOf(rules, c.id)}`).join(", ")}` : "";
}

/** A big round button at the head of a strip. */
export function bigButton(id: string, name: IconName, label: string, press: () => void, on = false): HTMLElement {
  return h("button", { type: "button", class: `i2-lead${on ? " on" : ""}`, dataset: { lead: id }, attrs: { title: label }, onclick: press }, icon(name), h("small", {}, label));
}

export const bar = (part: number): HTMLElement => h("span", { class: "i2-bar" }, h("i", { style: { width: `${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` } }));
