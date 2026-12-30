/** The page "Objets": every item of the rules by age, with a search and filters. */
import { h } from "../../../../libs/web/dom.ts";
import type { Guide } from "../pages/guide.ts";
import type { Page } from "../pages/pages.ts";
import { badge, itemPic } from "../pages/ui.ts";
import { type ItemEntry, itemsOf, noMaker, noUse } from "./analysis.ts";

const made = new WeakMap<Guide, ItemEntry[]>();
export const entriesOf = (g: Guide): ItemEntry[] => made.get(g) ?? made.set(g, itemsOf(g.rules, g.itemAge)).get(g)!;

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function list(g: Guide): Node {
  const all = entriesOf(g);
  const card = (e: ItemEntry) =>
    h("button", { type: "button", class: "item-card", dataset: { block: `obj:${e.id}` } }, itemPic(g, e.id), h("span", { class: "ref-text" }, h("span", {}, e.name), noMaker(e) ? h("small", { class: "flag" }, "sans fabricant") : null, noUse(e) ? h("small", { class: "flag" }, "sans usage") : null));
  const groups = [...new Set(all.map((e) => e.age))].sort((a, b) => a - b).map((age) => {
    const mine = all.filter((e) => e.age === age).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    const count = h("small", {}), cards = mine.map(card);
    return { age, mine, cards, count, box: h("section", {}, h("h2", {}, g.ages.includes(age) ? badge(age) : badge(age, "ailleurs"), " ", count), h("div", { class: "item-grid" }, ...cards)) };
  });
  const search = h("input", { type: "search", placeholder: "Chercher un objet", attrs: { "aria-label": "Chercher un objet" } });
  const age = h("select", { attrs: { "aria-label": "Âge" } }, h("option", { value: "" }, "Tous les âges"), ...groups.map(({ age: a }) => h("option", { value: String(a) }, g.ages.includes(a) ? `Âge ${a}` : "Ailleurs")));
  const only = h("select", { attrs: { "aria-label": "Montrer" } },
    h("option", { value: "" }, "Tous les objets"),
    h("option", { value: "maker" }, `Sans fabricant (${all.filter(noMaker).length})`),
    h("option", { value: "use" }, `Sans usage (${all.filter(noUse).length})`),
  );
  const total = h("span", { class: "quiet" });
  const filter = () => {
    const q = plain(search.value.trim());
    let n = 0;
    for (const x of groups) {
      let here = 0;
      x.mine.forEach((e, i) => {
        const keep = (!q || plain(e.name).includes(q)) && (!only.value || (only.value === "maker" ? noMaker(e) : noUse(e)));
        x.cards[i].hidden = !keep;
        if (keep) here++;
      });
      x.box.hidden = !here || !!age.value && Number(age.value) !== x.age;
      x.count.textContent = `${here} objet${here > 1 ? "s" : ""}`;
      if (!x.box.hidden) n += here;
    }
    total.textContent = `${n} sur ${all.length}`;
  };
  search.oninput = age.onchange = only.onchange = filter;
  filter();
  return h("div", {}, h("div", { class: "picks" }, search, age, only, total), ...groups.map((x) => x.box));
}

export const itemsPage = (g: Guide): Page => ({
  id: "objets",
  name: "Objets",
  head: () => [h("h1", {}, "Objets"), h("p", { class: "lead" }, "Tout ce qui se récolte, se fabrique et se dépense. Clique sur un objet pour voir d’où il vient et à quoi il sert.")],
  tabs: [{ id: "objets", name: "Objets", body: () => list(g) }],
});
