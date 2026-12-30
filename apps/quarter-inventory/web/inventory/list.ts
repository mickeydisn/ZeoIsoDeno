/** The list every inventory is made of: groups of cards, a search and filters. */
import { h } from "../../../../libs/web/dom.ts";
import type { Guide } from "../pages/guide.ts";
import { badge } from "../pages/ui.ts";

export interface Listed {
  /** Opens its sheet. */
  id: string;
  name: string;
  group: string;
  age: number;
  pic: () => Node;
  flags: string[];
  /** A button laid on the card, out of it: it does not open the sheet. */
  act?: () => HTMLElement;
}

/** `word`: what one entry is called; `only`: the extra filters, by the flag they keep. */
export function inventory(g: Guide, all: Listed[], word: [string, string], only: string[]): Node {
  const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const many = (n: number) => `${n} ${word[n > 1 ? 1 : 0]}`;
  const groups = [...new Set(all.map((e) => e.group))].map((name) => {
    const mine = all.filter((e) => e.group === name), count = h("small", {});
    const cards = mine.map((e) => {
      const card = h("button", { type: "button", class: "item-card", dataset: { block: e.id } }, e.pic(), h("span", { class: "ref-text" }, h("span", {}, e.name), ...e.flags.map((f) => h("small", { class: "flag" }, f))));
      return e.act ? h("div", { class: "item-acted" }, card, e.act()) : card;
    });
    return { mine, cards, count, box: h("section", {}, h("h2", {}, name, " ", count), h("div", { class: "item-grid" }, ...cards)) };
  });
  const ages = [...new Set(all.map((e) => e.age).filter(Boolean))].sort((a, b) => a - b);
  const search = h("input", { type: "search", placeholder: "Chercher", attrs: { "aria-label": "Chercher" } });
  const age = h("select", { attrs: { "aria-label": "Âge" } }, h("option", { value: "" }, "Tous les âges"), ...ages.map((a) => h("option", { value: String(a) }, g.ages.includes(a) ? `Âge ${a}` : "Ailleurs")));
  const flag = h("select", { attrs: { "aria-label": "Montrer" } }, h("option", { value: "" }, "Tout"), ...only.map((f) => h("option", { value: f }, `${f} (${all.filter((e) => e.flags.includes(f)).length})`)));
  const total = h("span", { class: "quiet" });
  const filter = () => {
    const q = plain(search.value.trim());
    let n = 0;
    for (const x of groups) {
      let here = 0;
      x.mine.forEach((e, i) => {
        const keep = (!q || plain(e.name).includes(q)) && (!flag.value || e.flags.includes(flag.value)) && (!age.value || e.age === Number(age.value));
        x.cards[i].hidden = !keep;
        if (keep) here++;
      });
      x.box.hidden = !here;
      x.count.textContent = many(here);
      n += here;
    }
    total.textContent = `${n} sur ${all.length}`;
  };
  search.oninput = age.onchange = flag.onchange = filter;
  filter();
  return h("div", {}, h("div", { class: "picks" }, search, age, flag, total), ...groups.map((x) => x.box));
}

export const ageBadge = (g: Guide, age: number): HTMLElement => g.ages.includes(age) ? badge(age) : badge(age, "ailleurs");
