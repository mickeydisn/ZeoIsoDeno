/// <reference lib="dom" />
/** Items as squares: the picture and the quantity, as in a bag. And the small lines every tab is made of. */
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";

export interface Square {
  id: string;
  /** Said to who cannot see the picture, and on hover. */
  title: string;
  n?: number | string;
  /** Top left. */
  badge?: string;
  cls?: string;
  disabled?: boolean;
  data?: Record<string, string>;
  press?(): void;
}

export function square(o: Square): HTMLElement {
  return h("button", { type: "button", class: `i2-sq ${o.cls ?? ""}`.trim(), title: o.title, disabled: !!o.disabled, attrs: { "aria-label": o.title }, dataset: o.data ?? {}, ...(o.press ? { onclick: o.press } : {}) },
    h("i", { style: { "background-image": `url(${iconUrl(o.id)})` } }),
    o.badge ? h("em", {}, o.badge) : null,
    o.n === undefined ? null : h("b", {}, String(o.n)));
}

/** The squares, then empty ones up to `least`. */
export const squares = (list: HTMLElement[], least = 0, cls = ""): HTMLElement =>
  h("div", { class: `i2-sqs ${cls}`.trim() }, ...list, ...Array.from({ length: Math.max(0, least - list.length) }, () => h("span", { class: "i2-sq empty" })));

export const bar = (part: number, name: string, cls = ""): HTMLElement =>
  h("div", { class: `i2-fill ${cls}`.trim(), attrs: { role: "progressbar", "aria-label": name } }, h("i", { style: { width: `${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` } }));

export const line = (left: string, right = ""): HTMLElement => h("div", { class: "i2-line" }, h("span", {}, left), h("small", {}, right));
export const title = (text: string, ...more: HTMLElement[]): HTMLElement => h("div", { class: "i2-line" }, h("h3", {}, text), ...more);
export const note = (text: string, cls = ""): HTMLElement => h("p", { class: `i2-note ${cls}`.trim() }, text);
