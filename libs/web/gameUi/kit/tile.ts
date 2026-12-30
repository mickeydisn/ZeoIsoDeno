/// <reference lib="dom" />
/**
 * The tile: a picture, a name, what it does, its price; or why it is closed. One for the whole game: to build, improve,
 * take down, draw, paint, choose.
 */
import { h } from "../../dom.ts";
import type { Line } from "../build/gains.ts";
import { itemPicture } from "./goods.ts";
import { icon } from "./icons.ts";
import { cls } from "./pieces.ts";

export interface TileOptions {
  name: string;
  picture: HTMLElement;
  /** Top left: how many stand. */
  mark?: string;
  /** Top right: the age it comes from. */
  corner?: string;
  /** What it does, in a few words. */
  note?: string | null;
  /** What is won and lost: the first ones are shown, all are said on hover. */
  gains?: Line[];
  /** What it asks (goods.ts). */
  cost?: HTMLElement | null;
  /** Why it is closed: grey, a lock. A press then leads to what opens it. */
  shut?: string | null;
  /** Why it cannot be done now, though it is open. */
  why?: string | null;
  on?: boolean;
  /** Lying (picture on the left), or big. */
  shape?: "line" | "big";
  title?: string;
  disabled?: boolean;
  data?: Record<string, string>;
  cls?: string;
  press?(e: MouseEvent): void;
}

const GAINS = 4;

const gain = (l: Line): HTMLElement => h("small", { class: l.down ? "bad" : "" }, l.text, l.item ? itemPicture(l.item) : null);

export function tile(o: TileOptions): HTMLButtonElement {
  const gains = o.gains ?? [], says = o.shut ? `${o.name} : ${o.shut}` : [o.title ?? o.name, ...gains.slice(GAINS).map((l) => l.text)].join("\n");
  return h("button", {
    type: "button",
    class: cls("ui-tile", o.shape, o.on && "on", o.shut && "shut", o.cls),
    title: says,
    disabled: !!o.disabled,
    dataset: o.data ?? {},
    attrs: { ...(o.on === undefined ? {} : { "aria-pressed": String(o.on) }), ...(o.shut && !o.press ? { "aria-disabled": "true" } : {}) },
    ...(o.press ? { onclick: o.press } : {}),
  }, o.picture,
    o.mark ? h("span", { class: "mark" }, o.mark) : null,
    o.shut ? h("span", { class: "corner" }, icon("lock")) : o.corner ? h("span", { class: "corner" }, o.corner) : null,
    h("b", {}, o.name),
    o.shut ? h("small", { class: "why" }, o.shut) : o.note ? h("small", {}, o.note) : null,
    !o.shut && gains.length ? h("span", { class: "gains" }, ...gains.slice(0, GAINS).map(gain)) : null,
    o.why ? h("small", { class: "why bad" }, o.why) : null,
    o.shut ? null : o.cost);
}

/** `lines`: lying tiles, wider. */
export const tiles = (list: HTMLElement[], lines = false): HTMLElement => h("div", { class: cls("ui-tiles", lines && "lines") }, ...list);
