/** The page of an inventory of things, and the sheet of one of them. */
import { h } from "../../../../libs/web/dom.ts";
import { itemRef, linkRef, refView } from "../items/links.ts";
import type { Guide } from "../pages/guide.ts";
import { icon } from "../pages/icons.ts";
import { playButton } from "../sounds/play.ts";
import { ageBadge, inventory } from "./list.ts";
import { sprite } from "./sprite.ts";
import type { Thing } from "./thing.ts";
import { thingsOf } from "./all.ts";

export const UNUSED = "pas dans le jeu";

const pic = (t: Thing, size: number): Node => t.sound ? h("span", { class: "sign-mini" }, "▶") : t.pics.length ? sprite(t.pics[0], size) : h("span", { class: "sign-mini" }, icon("map"));

export const thingList = (g: Guide, list: Thing[], word: [string, string]): Node =>
  inventory(g, list.map((t) => ({ id: t.id, name: t.name, group: t.group, age: t.age, pic: () => pic(t, 56), flags: t.unused ? [UNUSED] : [], act: t.sound ? () => playButton(t.sound!, true) : undefined })), word, [UNUSED]);

function about(g: Guide, t: Thing, go: (id: string) => void): Node[] {
  const part = (title: string, list: Node[]) => list.length ? h("section", {}, h("h3", {}, title), h("div", { class: "refs wrap" }, ...list)) : null;
  const builds = t.builds.flatMap((id) => {
    const def = g.build(id);
    return def ? [refView(linkRef(g, { kind: "build", label: def.name, ref: id, items: [] }), go, `âge ${def.age ?? 1}`)] : [];
  });
  return [
    h("p", {}, t.age ? ageBadge(g, t.age) : null, " ", t.group, t.unused ? h("b", { class: "flag" }, ` · ${UNUSED}`) : null),
    t.sound ? playButton(t.sound) : null,
    t.pics.length ? h("div", { class: "sprites" }, ...t.pics.map((p) => sprite(p, 150))) : null,
    ...t.text.map((x) => h("p", {}, x)),
    part("Objets", t.items.filter((id) => g.rules.items.some((i) => i.id === id)).map((id) => refView(itemRef(g, id), go))),
    part("Bâtiments", builds),
  ].filter((x) => x !== null);
}

export function thingSheet(g: Guide, id: string, go: (id: string) => void): { name: string; body: () => Node[] } | undefined {
  const t = thingsOf(g).find((x) => x.id === id);
  return t && { name: t.name, body: () => about(g, t, go) };
}

/** On the sheet of an item: what of the world gives or takes it. */
export function ofItem(g: Guide, item: string, go: (id: string) => void): HTMLElement | null {
  const list = thingsOf(g).filter((t) => t.items.includes(item));
  if (!list.length) return null;
  return h("section", {}, h("h3", {}, `Dans le monde (${list.length})`), h("div", { class: "refs wrap" }, ...list.map((t) => refView({ key: t.id, name: t.name, pic: () => pic(t, 32) as HTMLElement, open: t.id }, go, t.group))));
}
