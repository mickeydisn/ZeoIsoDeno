/// <reference lib="dom" />
/** The pictures and buttons the screens (ui.ts) are made of. */
import { h } from "../../../../libs/web/dom.ts";
import type { PieceSort, Says } from "./gives.ts";
import type { Ground } from "./ground.ts";
import type { SheetIcon } from "./sheet.ts";

export type Press = (e: Event) => void;
export type Glyph = "close" | "bin" | "back" | "house" | "lock" | "help" | "gear" | "hammer" | SheetIcon | Says["icon"] | `is-${PieceSort | "building" | "decor"}`;
/** The pictures of the pieces of way, which have no tile of their own: the ways on the ground, seen as the map is. */
const WAY_ART: Record<"plaza" | "wide", string> = {
  plaza:
    '<path fill="#8cbf5a" d="M32 8l30 24-30 24L2 32z"/><path fill="#e8d8b4" d="M32 13l23 19-23 19L9 32z"/><path fill="#8cbf5a" d="M32 23l11 9-11 9-11-9z"/><circle cx="32" cy="29" r="6" fill="#3f7a33"/>',
  wide:
    '<path fill="#8cbf5a" d="M32 8l30 24-30 24L2 32z"/><path fill="#e8d8b4" d="M42 16l12 9.600-32 25.600-12-9.600z"/><path fill="none" stroke="#a98d5f" stroke-width="1.500" stroke-dasharray="4 3" d="M48 20.800L16 46.400"/>',
};
export const wayArt = (how: "plaza" | "wide") => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${WAY_ART[how]}</svg>`)}")`;
/** A small picture that says something: its name for a finger held or a reader. */
export const badge = (glyph: Glyph, name: string) => h("i", { class: `glyph ${glyph}`, attrs: { role: "img", "aria-label": name, title: name } });

/** A tile of each ground, for the home panel: its top and its two sides, seen as the map is. */
const SIDES = '<path fill="#8a6a45" d="M2 11l18 9v6L2 17z"/><path fill="#6b5036" d="M38 11l-18 9v6l18-9z"/>';
const TILES: Record<Ground, string> = {
  flat: `${SIDES}<path fill="#8cbf5a" d="M20 2l18 9-18 9-18-9z"/>`,
  slope: '<path fill="#8a6a45" d="M2 17l18 4v5L2 22z"/><path fill="#6b5036" d="M38 7l-18 14v5l18-14z"/><path fill="#a4d06c" d="M20 3l18 4-18 14-18-4z"/>',
  void:
    '<path fill="#fff" fill-opacity=".45" d="M11 6.5l9 4.500-9 4.500-9-4.500zM29 6.500l9 4.500-9 4.500-9-4.500z"/><path fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 2" d="M20 2l18 9-18 9-18-9zM2 11v6l18 9 18-9v-6M20 20v6"/>',
};
export const tileIcon = (g: Ground) => {
  const i = h("i", { class: "tileicon", attrs: { "aria-hidden": "true" } });
  i.innerHTML = `<svg viewBox="0 0 40 28">${TILES[g]}</svg>`;
  return i;
};

export const button = (act: string, cls: string, press: Press, text: string, glyph?: Glyph, disabled = false) =>
  h("button", { type: "button", class: cls, disabled, dataset: { act }, onclick: press }, glyph ? h("i", { class: `glyph ${glyph}` }) : null, h("span", {}, text));
/** A button that says what is on, and changes it at a touch. */
export const flip = (act: string, press: Press) => h("button", { type: "button", dataset: { act }, onclick: press }, h("span", {}), h("i", { class: "glyph swap" }));
/** A square button with only its glyph, centred. */
export const square = (act: string, label: string, press: Press, glyph: Glyph, cls = "sq") =>
  h("button", { type: "button", class: cls, dataset: { act }, attrs: { "aria-label": label }, onclick: press }, h("i", { class: `glyph ${glyph}` }));
