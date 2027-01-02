/** One thing a sheet of an item names: its picture, its name, and where a click leads. */
import { h } from "../../../../libs/web/dom.ts";
import { blockPic, buildPic } from "../blocks/pictures.ts";
import type { Guide } from "../pages/guide.ts";
import { icon } from "../pages/icons.ts";
import { itemPic } from "../pages/ui.ts";
import { villagesOf } from "../pages/villages.ts";
import type { Link } from "./analysis.ts";

export interface Ref {
  key: string;
  name: string;
  pic: () => HTMLElement;
  /** Another sheet. */
  open?: string;
  /** A page. */
  href?: string;
}

export const itemId = (id: string) => `obj:${id}`;
export const itemRef = (g: Guide, id: string): Ref => ({ key: itemId(id), name: g.item(id), pic: () => itemPic(g, id), open: itemId(id) });

const sign = (name: string) => () => h("span", { class: "sign-mini" }, icon(name));
const page = (age: number, tab: string) => `?page=age${age}&onglet=${tab}`;

export function linkRef(g: Guide, l: Link): Ref {
  const key = `${l.kind}:${l.ref ?? l.label}`, name = l.label;
  const def = g.build(l.kind === "recipe" ? g.rules.recipes.find((r) => r.id === l.ref)?.at : l.ref);
  if (l.kind === "build" || l.kind === "recipe") {
    const block = def && (g.blocks.find((b) => b.name === name && b.used.some((q) => q.def === def)) ?? g.blocks.find((b) => b.work === def)), quarter = g.quarters.find((q) => q.def === def);
    const pic = () => block ? blockPic(g, block, "mini") : def ? buildPic(g, def, "mini") : sign("craft")();
    return { key, name, pic, open: block?.id, href: !block && quarter ? page(quarter.age, "quartiers") : undefined };
  }
  if (l.kind === "research") {
    const r = g.researches.get(l.ref ?? "");
    return { key, name, pic: () => r?.blocks[0] ? blockPic(g, r.blocks[0], "mini") : sign("research")(), href: r ? `${page(r.age, "recherches")}&savoir=${encodeURIComponent(r.u.id)}` : undefined };
  }
  if (l.kind === "village") {
    const v = villagesOf(g).find((x) => x.id === l.ref);
    return { key, name, pic: sign("town"), href: v ? page(v.age, "autres") : undefined };
  }
  if (l.kind === "goal") return { key, name, pic: sign("key"), href: page(g.questAge.get(l.ref ?? "") ?? 1, "histoire") };
  return { key, name, pic: sign(l.kind === "hand" ? "bag" : l.kind === "order" ? "store" : "map") };
}

/** A picture and a name; a button or a link when it leads somewhere. */
export function refView(x: Ref, go: (id: string) => void, more: string | null = null, cls = ""): HTMLElement {
  const inside = [x.pic(), h("span", { class: "ref-text" }, h("span", {}, x.name), more ? h("small", {}, more) : null)];
  const set = { class: `ref ${cls}`.trim(), title: more ? `${x.name} (${more})` : x.name };
  if (x.open) return h("button", { ...set, type: "button", onclick: () => go(x.open!) }, ...inside);
  return x.href ? h("a", { ...set, href: x.href }, ...inside) : h("span", set, ...inside);
}
