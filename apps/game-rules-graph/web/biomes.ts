/// <reference lib="dom" />
/** The "Biomes" part of a card (model/biomes.ts) drawn: tags of biomes, one compact row an asset. */
import { appHref } from "../../../libs/web/appNav.ts";
import { h } from "../../../libs/web/dom.ts";
import type { BiomeBlock, BiomeRow, SpreadView, Tag } from "./model/biomes.ts";

/** Tags and rows shown before "more". */
const TAGS = 8, ROWS = 8;

export interface BiomePictures {
  picture: (sheet: string, label: string) => HTMLElement;
  /** The asset in the Asset Manager, when it is there. */
  href: (sheet: string, label: string) => string | undefined;
}

const tag = (t: Tag) =>
  h("span", { class: t.mark ? "biome-tag rare" : "biome-tag", title: t.title },
    h("i", { style: { background: t.color } }), t.name, " ", h("b", null, t.value),
    h("small", null, `${t.cover} of land${t.mark ? ` · ${t.mark}` : ""}`));

function folded(list: HTMLElement[], first: number, cls: string, label: (rest: number) => string): HTMLElement {
  const box = h("div", { class: cls }, ...list.slice(0, first));
  if (list.length > first) {
    const more = h("button", { type: "button", class: "mini more", onclick: () => (more.remove(), box.append(...list.slice(first))) }, label(list.length - first));
    box.append(more);
  }
  return box;
}

const spread = (s: SpreadView) =>
  h("div", { class: "biome-spread" },
    h("span", { class: s.none ? "biome-head warn" : "biome-head" }, s.head),
    folded(s.tags.map(tag), TAGS, "biome-tags", (n) => `+${n} more`));

function row(pictures: BiomePictures, r: BiomeRow): HTMLElement {
  const href = pictures.href(r.sheet, r.label);
  return h("div", { class: "biome-row" },
    pictures.picture(r.sheet, r.label),
    h("div", null,
      href ? h("a", { href: appHref(href), target: "_blank", rel: "noopener", title: "In the Asset Manager" }, r.name) : h("span", null, r.name),
      r.spread ? spread(r.spread) : null));
}

export function biomeSection(b: BiomeBlock, pictures: BiomePictures): HTMLElement {
  return h("div", { class: "card-sec biomes" },
    h("h3", null, b.title),
    b.placed ? h("p", null, b.placed) : null,
    b.total ? spread(b.total) : null,
    ...b.warnings.map((w) => h("p", { class: "biome-warn" }, w)),
    b.rows.length ? folded(b.rows.map((r) => row(pictures, r)), ROWS, "biome-rows", (n) => `Show all (${n + ROWS})`) : null,
    ...b.elsewhere.map((e) => h("details", null, h("summary", null, `${e.name}: ${e.spread.head}`), e.spread.tags.length ? spread(e.spread) : null)),
    ...b.notes.map((n) => h("p", { class: "note" }, n)),
    b.unit ? h("p", { class: "note" }, b.unit) : null);
}
