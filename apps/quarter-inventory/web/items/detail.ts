/** The sheet of one item: its chain, who makes it, what it serves, who waits for it. */
import { h } from "../../../../libs/web/dom.ts";
import { ofItem } from "../inventory/sheet.ts";
import type { Guide } from "../pages/guide.ts";
import { badge, quiet } from "../pages/ui.ts";
import type { ItemEntry, Link } from "./analysis.ts";
import { chainGraph } from "./graph.ts";
import { itemRef, linkRef, refView } from "./links.ts";
import { entriesOf } from "./page.ts";

const MOST = 3;

function cut(list: HTMLElement[]): HTMLElement {
  const box = h("div", { class: "refs" }, ...list.length > MOST + 1 ? list.slice(0, MOST) : list);
  if (list.length > MOST + 1) box.append(h("button", { type: "button", class: "more", onclick: () => box.replaceChildren(...list) }, `+ ${list.length - MOST} autres`));
  return box;
}

function about(g: Guide, e: ItemEntry, go: (id: string) => void) {
  const line = (l: Link, verb: string) =>
    h("div", { class: "line" }, refView(linkRef(g, l), go, l.n ? `il en faut ${l.n}` : null), l.items.length ? h("span", { class: "quiet" }, verb) : null, ...l.items.map((s) => refView(itemRef(g, s.id), go, `${s.n}`, "small")));
  const part = (title: string, list: Link[], verb: string, none: string) => h("section", {}, h("h3", {}, `${title} (${list.length})`), list.length ? cut(list.map((l) => line(l, verb))) : quiet(none));
  const research = e.used.filter((l) => l.kind === "research");
  return [
    h("p", {}, badge(e.age, g.ages.includes(e.age) ? undefined : "ailleurs"), g.ages.includes(e.age) ? ` Apparaît à l’âge ${e.age}.` : " Apparaît sur les autres mondes.", `${e.tool ? " C’est un outil." : ""}`),
    chainGraph(g, e, go),
    part("Fait par", e.made, "à partir de", "Personne ne le fabrique."),
    part("Bâtiments", e.used.filter((l) => l.kind === "build"), "pour faire", "Aucun bâtiment."),
    part("Recettes", e.used.filter((l) => l.kind === "recipe"), "pour faire", "Aucune recette."),
    part("Recherches", research, "", "Aucune recherche."),
    part("Autres usages", e.used.filter((l) => l.kind === "other"), "", "Aucun autre."),
    part("Villages, commandes et objectifs", e.asked, "contre", "Personne ne le demande."),
    ofItem(g, e.id, go),
  ].filter((x) => x !== null);
}

export function itemSheet(g: Guide, id: string, go: (id: string) => void): { name: string; body: () => Node[] } | undefined {
  const e = id.startsWith("obj:") ? entriesOf(g).find((x) => `obj:${x.id}` === id) : undefined;
  return e && { name: e.name, body: () => about(g, e, go) };
}
