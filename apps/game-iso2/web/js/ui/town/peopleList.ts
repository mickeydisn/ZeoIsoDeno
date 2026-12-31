/// <reference lib="dom" />
/** "Habitants": the people one by one, filtered; a click looks at one and opens what it remembers. */
import type { Citizen } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { bar, bareButton, choices, note, row, stack, table } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { dress, fill, write } from "./common.ts";
import { filterPeople, groupPeople, memoryOf, type PeopleFilter, peopleOf, type Person } from "./peopleModel.ts";
import type { Page } from "./peopleTab.ts";

const FILTERS: [PeopleFilter, string][] = [["all", "Tous"], ["unhappy", "Il leur manque"], ["far", "Logent loin"], ["free", "Sans travail"]];
const COLS = "calc(90 * var(--u)) minmax(0, 1fr) minmax(0, 1.2fr) calc(44 * var(--u))";

interface Line {
  root: HTMLElement;
  name: HTMLElement;
  trade: HTMLElement;
  lack: HTMLElement;
  bonus: HTMLElement;
}

export function peopleList(page: Page) {
  let filter: PeopleFilter = "all", opened: number | null = null, openKey = "", shown: PeopleFilter | null = null;
  const lines = new Map<number, Line>();
  const chips = choices<PeopleFilter>(FILTERS.map(([id, label]) => ({ id, label })), filter, (id) => (filter = id, page.redraw()), "who");
  const none = note("Personne ici."), list = h("div", { class: "ui-table ui-scroll town-people", style: { "--cols": COLS } });
  const root = stack(chips, table(COLS, ["Nom", "Métier", "Il lui manque", "Bonus"]), none, list);
  // what the opened one remembers, under its line
  const memory = h("div", { class: "town-memory" });

  function personRow(p: Person): HTMLElement {
    let r = lines.get(p.id);
    if (!r) {
      const name = h("span", { class: "ui-cut" }), trade = h("span", { class: "ui-cut dim" }), lack = h("span", {}), bonus = h("b", { class: "end ok" });
      const root = bareButton({ dataset: { k: `man:${p.id}`, man: String(p.id) }, onclick: () => {
        const z = page.host().state.citizens.find((q) => q.id === p.id);
        if (z) page.host().look(z.x, z.y);
        opened = opened === p.id ? null : p.id;
        page.redraw();
      } }, name, trade, lack, bonus);
      lines.set(p.id, r = { root, name, trade, lack, bonus });
    }
    const lack = p.stop || p.lacks.join(", ");
    write(r.name, p.name);
    write(r.trade, p.trade);
    write(r.lack, lack || "rien");
    dress(r.lack, `ui-cut ${lack ? "gold" : "dim"}`);
    write(r.bonus, p.bonus);
    dress(r.root, p.id === opened ? "on" : "");
    r.root.title = `${p.kind} · ${p.trade} · ${p.home}. ${p.doing}. Toucher : aller le voir`;
    return r.root;
  }

  /** The card of the opened one, written only when it changes. */
  function drawMemory(z: Citizen, p: Person): HTMLElement {
    const { state, rules } = page.host(), m = memoryOf(state, rules, z), key = JSON.stringify([p, m]);
    if (key === openKey) return memory;
    openKey = key;
    const part = (name: string, list: string[]) => list.length ? [h("div", {}, h("b", {}, name), ...list.map((x) => h("small", { class: "town-line" }, x)))] : [];
    memory.replaceChildren(
      h("div", {}, `${p.kind} · dort : ${p.home}${p.doing === p.stop ? "" : ` · ${p.doing}`}`),
      ...(p.bonusWhy ? [h("small", {}, `Bonus : ${p.bonusWhy}`)] : []),
      ...(p.better ? [h("small", { class: "ok" }, `Travaillerait mieux à : ${p.better}`)] : []),
      ...(!m ? [h("small", {}, "Aucun souvenir pour l'instant.")] : [
        row(h("b", {}, `Humeur ${m.mood}`), bar(m.mood / 100, "Humeur")),
        h("div", {}, m.trip),
        ...(m.way ? [h("small", {}, m.way)] : []),
        ...(m.day.length ? [h("div", { class: "town-day" }, ...m.day.map((d, i) => h("i", { class: `s${i}`, title: d.word, style: { width: `${d.share * 100}%` } }))),
          h("small", {}, m.day.map((d) => `${d.word} ${Math.round(d.share * 100)} %`).join(" · "))] : []),
        ...part("Derniers gestes", m.deeds),
        ...part("Croisés", m.met),
      ]));
    return memory;
  }

  function draw(): void {
    const { state, rules } = page.host(), all = peopleOf(state, rules, page.say);
    FILTERS.forEach(([id, label], i) => {
      const b = chips.children[i] as HTMLElement;
      write(b, `${label} ${filterPeople(all, id).length}`);
      b.className = id === filter ? "on" : "";
      b.setAttribute("aria-pressed", String(id === filter));
    });
    const some = filterPeople(all, filter);
    none.hidden = !!some.length;
    const rows = groupPeople(some).flatMap((g) => g.people.flatMap((p) => {
      const line = personRow(p), z = p.id === opened ? state.citizens.find((q) => q.id === p.id) : undefined;
      return z ? [line, drawMemory(z, p)] : [line];
    }));
    // a line does not move under the mouse: they are sorted again when it leaves, or when somebody comes or goes
    const there = [...list.children] as HTMLElement[], men = rows.filter((e) => e.dataset.man);
    const same = there.filter((e) => e.dataset.man).length === men.length && men.every((e) => there.includes(e));
    if (filter !== shown || !same || rows.indexOf(memory) !== there.indexOf(memory) || !list.matches?.(":hover")) fill(list, rows);
    shown = filter;
    const live = new Set(all.map((p) => p.id));
    for (const id of lines.keys()) if (!live.has(id)) lines.delete(id);
  }

  /** Asked from a need: who lacks something. */
  return { root, draw, show: (f: PeopleFilter) => void (filter = f) };
}
