/// <reference lib="dom" />
/** Left menu: the variants (animation config), the reference animations and the palette of the sheet. */
import { ASSET_CELL_H, ASSET_CELL_W } from "@iso-engine/config/paths.ts";
import { maskColour, rgbToHex } from "@iso-engine/generator/anim/color.ts";
import type { PaletteColour } from "@iso-engine/generator/anim/palette.ts";
import type { SourceSheet, Variant } from "../types.ts";
import { h } from "../../../../libs/web/dom.ts";

/** Colour of part `i` in the Parts view and the menus. */
export const partHex = (i: number): string => rgbToHex(...maskColour(i));

/** "Gemini_Generated_Image_k854kuk854kuk854.png" -> "k854kuk854kuk854": the part that tells sheets apart. */
export function shortName(file: string): string {
  return file.replace(/\.png$/i, "").replace(/^Gemini_Generated_Image_/, "");
}

/** The variants (default first), with a dot on the unsaved ones. */
export function renderVariants(
  el: HTMLElement,
  names: string[],
  current: string,
  dirty: (name: string) => boolean,
  onPick: (name: string) => void,
): void {
  el.replaceChildren(...names.map((name) => {
    const btn = h(
      "button",
      {
        type: "button",
        class: name === current ? "menu-item is-active" : "menu-item",
        title: `${name}.json`,
      },
      h("span", { class: "name" }, name),
      dirty(name)
        ? h("span", { class: "dirty-dot", title: "Unsaved changes" })
        : null,
    );
    btn.addEventListener("click", () => onPick(name));
    return btn;
  }));
}

export function renderSources(
  el: HTMLElement,
  sources: SourceSheet[],
  current: string,
  onPick: (file: string) => void,
): void {
  el.replaceChildren(...sources.map((s) => {
    const rows = Math.floor(s.height / ASSET_CELL_H),
      cols = Math.floor(s.width / ASSET_CELL_W);
    const btn = h(
      "button",
      {
        type: "button",
        class: s.file === current ? "menu-item is-active" : "menu-item",
        title: `${s.file}\n${s.width}×${s.height}`,
      },
      h("span", { class: "name" }, shortName(s.file)),
      h("span", { class: "badge unused" }, `${cols}×${rows}`),
    );
    btn.addEventListener("click", () => onPick(s.file));
    return btn;
  }));
  if (!sources.length) {
    el.append(h("p", { class: "empty" }, "No PNG in the reference folder."));
  }
}

export function renderPalette(
  el: HTMLElement,
  palette: PaletteColour[],
  v: Variant,
  onPick: (hex: string) => void,
): void {
  el.replaceChildren(...palette.map((c) => {
    const part = c.label ? v.parts[c.label - 1] : null;
    const mark = part
      ? h("span", {
        class: "mark",
        style: { background: partHex(c.label - 1) },
      })
      : h("span", { class: "mark none" }, "✕");
    const btn = h("button", {
      type: "button",
      class: "chip",
      style: { background: c.hex },
      title: `${c.hex} · ${(c.share * 100).toFixed(1)}% · ${
        part ? part.name : "no part"
      }\nClick: add to the selected part`,
    }, mark);
    btn.addEventListener("click", () => onPick(c.hex));
    return btn;
  }));
  if (!palette.length) el.append(h("p", { class: "hint" }, "…"));
}
