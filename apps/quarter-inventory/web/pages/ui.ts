/** The small pieces every page is made of: tables, badges of the ages, things with their picture, prices, links. */
import { h } from "../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import type { Stack, UnlockDef } from "@iso-engine/game/types.ts";
import { type Guide, type GuideBlock, namedBlock } from "./guide.ts";
import { icon } from "./icons.ts";
import { blockPic } from "../blocks/pictures.ts";
import { type Gain, number } from "./words.ts";

export type Part = Node | string | null;

const COLORS = ["#b08a5a", "#4caf6a", "#3d9be0", "#9b7ad6", "#e0813a", "#d9527a", "#35bdb2"];
export const ageColor = (age: number): string => COLORS[(Math.max(1, age) - 1) % COLORS.length];

export const badge = (age: number, text = `âge ${age}`): HTMLElement => h("b", { class: "badge", style: { background: ageColor(age) } }, text);
export const quiet = (text: string): HTMLElement => h("span", { class: "quiet" }, text);
export const small = (...parts: Part[]): HTMLElement => h("small", {}, ...parts);

export const itemPic = (g: Guide, id: string): HTMLElement => h("img", { class: "item", src: iconUrl(id), alt: g.item(id), title: g.item(id), loading: "lazy" });
export const thing = (g: Guide, id: string, count = ""): HTMLElement => h("span", { class: "thing" }, itemPic(g, id), `${count}${g.item(id)}`);
/** Many things: their pictures alone, the names under the mouse. */
export const things = (g: Guide, ids: readonly string[], most = 99): HTMLElement =>
  ids.length <= 2 ? h("span", {}, ...ids.map((i) => thing(g, i))) : h("span", { class: "many" }, ...ids.slice(0, most).map((i) => itemPic(g, i)), ids.length > most ? small(`+${ids.length - most}`) : null);

export const price = (g: Guide, cost: readonly Stack[]): HTMLElement => cost.length ? h("span", { class: "price" }, ...cost.map((s) => thing(g, s.id, `${number(s.n)} `))) : quiet("gratuit");

export const gainLine = (g: Guide, x: Gain, most = 99): HTMLElement =>
  h("span", { class: "gain" }, icon(x.icon), h("span", {}, x.big ? h("b", {}, x.big) : null, x.big ? " " : "", x.text, x.items?.length ? " " : "", x.items?.length ? things(g, x.items, most) : null));
export const gainLines = (g: Guide, list: Gain[], most = 99): HTMLElement => h("span", { class: "gains" }, ...list.map((x) => gainLine(g, x, most)));

export interface Row {
  age?: number;
  cells: Part[][];
  cls?: string;
  /** The block a click on the row opens. */
  block?: string;
}
export function table(head: string[], rows: Row[], cls = ""): HTMLElement {
  if (!rows.length) return h("p", { class: "quiet" }, "Rien à cet âge.");
  return h(
    "div",
    { class: `scroll ${cls}` },
    h(
      "table",
      {},
      h("thead", {}, h("tr", {}, ...head.map((x) => h("th", {}, x)))),
      h("tbody", {}, ...rows.map((r) =>
        h(
          "tr",
          { class: `${r.age ? "aged" : ""}${r.block ? " opens" : ""}${r.cls ? ` ${r.cls}` : ""}`, style: r.age ? { "--c": ageColor(r.age) } : undefined, dataset: r.block ? { block: r.block } : undefined, ...(r.block ? { tabIndex: 0 } : {}) },
          ...r.cells.map((c) => h("td", {}, ...c)),
        )
      )),
    ),
  );
}

/** A block in a line of others: its picture and its name, a click opens it. */
export const chip = (g: Guide, b: GuideBlock, more: Part = null): HTMLElement =>
  h("button", { type: "button", class: "chip", dataset: { block: b.id }, style: { "--c": ageColor(b.age) }, title: `${b.name}, âge ${b.age}` }, blockPic(g, b, "mini"), h("span", {}, b.name, more ? h("br") : null, more));
export const chips = (...list: HTMLElement[]): HTMLElement => h("div", { class: "chips" }, ...list);

/** What must stand before it in the quarter: one of these. */
export function asksOf(g: Guide, b: GuideBlock): HTMLElement {
  const asks = b.kind?.asks ?? [], out: Part[] = [];
  if (b.kind?.near) out.push(h("span", {}, b.kind.near === "ore" ? "un gisement" : "le bord de l’eau"));
  // the same block may answer to two names, in two quarters
  const list = [...new Set(asks.map((id) => namedBlock(g, b.type, id) ?? id))];
  for (const [i, x] of list.entries()) out.push(i ? " ou " : out.length ? " et " : "", typeof x === "string" ? x : h("span", { class: "asked" }, blockPic(g, x, "mini"), x.name));
  return out.length ? h("span", { class: "asks" }, ...out) : quiet("—");
}

export const vialsOf = (g: Guide, u: UnlockDef): HTMLElement =>
  u.cost.length ? h("span", { class: "vials" }, ...u.cost.map((s) => h("span", { class: "vial", style: { "border-color": ageColor(g.vials.get(s.id) ?? 1) } }, itemPic(g, s.id), `${number(s.n)} ${g.item(s.id)}`))) : quiet("offert");

/** The research that opens it, and its price; else the quarter that comes with it. */
export function opener(g: Guide, b: GuideBlock): HTMLElement {
  const by = [...g.researches.values()].filter((r) => r.blocks.includes(b) || b.type === "lone" && r.builds.includes(b.work!)).sort((x, y) => x.age - y.age)[0];
  if (by) return h("span", { class: "opener" }, by.u.name, vialsOf(g, by.u));
  return quiet(b.type === "lone" ? `ouvert dès l’âge ${b.age}` : "ouvert avec le quartier");
}
