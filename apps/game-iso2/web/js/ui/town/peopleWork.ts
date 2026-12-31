/// <reference lib="dom" />
/** "Travail": every work place, its state and its crew of little people, the places of one building together. */
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/pictures/buildIcons.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { SEND_LABEL, troubledIds, troublesNow } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import { apart, button, choices, crew, note, row, stack, table } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { dress, fill, write } from "./common.ts";
import { type WorkGroup, workOf, type Workplace } from "./peopleModel.ts";
import type { Page } from "./peopleTab.ts";

type Filter = "stuck" | "short" | "paused" | "all";
const COLS = "minmax(0, 1fr) minmax(0, 1.2fr) calc(150 * var(--u))";
/** The posts by what the troubles of the village say of them (messages/troubles.ts). */
const filtersOf = ({ bad }: ReturnType<typeof troubledIds>): Record<Filter, (w: Workplace) => boolean> => ({
  stuck: (w) => bad.has(w.id),
  short: (w) => !bad.has(w.id) && !w.why && w.now < w.wanted,
  paused: (w) => !bad.has(w.id) && !!w.why,
  all: () => true,
});
const LABELS: [Filter, string][] = [["stuck", "Postes bloqués"], ["short", "Manque du monde"], ["paused", "En attente"], ["all", "Tous les postes"]];

interface Line {
  root: HTMLElement;
  why: HTMLElement;
  team: HTMLElement;
  best: HTMLElement;
  crew: string;
  wanted: number;
}

export function peopleWork(page: Page) {
  let filter: Filter | null = null, order: number[] = [];
  const groups = new Map<number, { root: HTMLElement; head: HTMLElement; count: HTMLElement; rows: HTMLElement }>(), places = new Map<number, Line>();
  const filters = choices<Filter>(LABELS.map(([id, label]) => ({ id, label })), null, (id) => (filter = id, page.redraw()), "show");
  const none = note("Aucun poste de travail encore."), list = stack();
  /** Posts without anybody: the same button as everywhere. */
  let empty: number[] = [];
  const send = button({ text: SEND_LABEL, kind: "go", mini: true, data: { k: "work:send" }, press: () => (page.send(empty), page.redraw()) });
  const root = stack(filters, send, table(COLS, ["Métier", "État", "Équipe"]), none, list);
  let troubled = troubledIds([]);

  const go = (id: number) => {
    const p = page.host().state.placed.find((q) => q.id === id);
    if (p) page.host().look(centerOf(p).x, centerOf(p).y);
  };
  const ask = (id: number, n: number) => {
    page.host().act({ type: "configure", id, set: { crew: n } });
    page.redraw();
  };

  function groupOf(g: WorkGroup) {
    let r = groups.get(g.id);
    if (!r) {
      const count = h("small", {}), rows = h("div", { class: "ui-table", style: { "--cols": COLS } });
      const head = apart(row(picture(buildIconUrl(g.def)), h("b", {}, g.def.name), count), button({ text: "Y aller", mini: true, data: { k: `go:${g.id}` }, press: () => go(g.id) }));
      groups.set(g.id, r = { root: h("div", { class: "ui-stack", dataset: { group: String(g.id) } }, head, rows), head, count, rows });
    }
    const one = g.rows.length === 1 && !g.def.grows;
    r.head.hidden = one;
    write(r.count, g.short ? `il en manque ${g.short}` : `${g.now} / ${g.places}`);
    dress(r.count, g.short ? "gold" : "");
    fill(r.rows, g.rows.map((w) => placeOf(w, one ? g : null)));
    return r;
  }

  /** `alone`: its building has no other place, the line names it and leads to it. */
  function placeOf(w: Workplace, alone: WorkGroup | null): HTMLElement {
    let r = places.get(w.id);
    if (!r) {
      const name = alone ? button({ text: w.name, kind: "link", data: { k: `go:${alone.id}` }, press: () => go(alone.id) }) : h("span", { class: "ui-cut" }, w.name);
      const why = h("span", {}), team = h("span", {});
      const best = button({ text: "Mettre les mieux faits", mini: true, title: "Échange des habitants : ceux dont le logement est de l'âge du métier viennent ici, aucune place ne reste vide", data: { k: `best:${w.id}` }, press: () => (page.host().act({ type: "bestCrew", id: w.id }), page.redraw()) });
      places.set(w.id, r = { root: h("div", { dataset: { place: String(w.id) } }, name, stack(why, best), team), why, team, best, crew: "", wanted: 0 });
    }
    r.wanted = w.wanted;
    const why = troubled.nobody.has(w.id) ? "Personne au travail" : w.why;
    const word = why || (w.away ? `${w.away} en pause` : w.now < w.wanted ? "Il manque du monde" : w.now ? "Au travail" : "Personne demandé");
    write(r.why, word);
    dress(r.why, troubled.bad.has(w.id) ? "bad" : w.now < w.wanted && !w.why ? "gold" : "dim");
    r.best.hidden = !w.better;
    r.root.title = w.age === null ? "" : `Métier de l'âge ${w.age}${w.now ? ` · logés au même âge : ${w.fit} / ${w.now}` : ""}`;
    const key = `${w.now}:${w.wanted}:${w.places}:${w.off}`;
    if (key !== r.crew) {
      r.crew = key;
      const active = globalThis.document.activeElement as HTMLElement | null, k = active && r.team.contains(active) ? active.dataset.k : undefined;
      const team = crew({ now: w.now, want: w.wanted, max: w.places, ask: (n) => ask(w.id, n), data: (n) => ({ k: `crew:${w.id}:${n}` }) });
      if (w.off) { for (const b of [...team.children] as HTMLButtonElement[]) b.disabled = true; }
      r.team.replaceChildren(team);
      if (k) r.team.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus({ preventScroll: true });
    }
    return r.root;
  }

  /** The order stays while one looks: what is new comes last, and it is sorted when the tab opens. */
  function draw(sort: boolean): { now: number; places: number } {
    const { state, rules } = page.host(), w = workOf(state, rules, page.say), ids = w.groups.map((g) => g.id);
    order = sort || !order.length ? ids : [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))];
    const by = new Map(w.groups.map((g) => [g.id, g])), all = w.groups.flatMap((g) => g.rows);
    troubled = troubledIds(troublesNow(state, rules, page.say));
    const IS = filtersOf(troubled);
    empty = all.filter((p) => troubled.nobody.has(p.id)).map((p) => p.id);
    send.hidden = !empty.length;
    const show = filter ?? (all.some(IS.stuck) ? "stuck" : "all");
    none.hidden = !!ids.length;
    fill(list, order.map((id) => groupOf(by.get(id)!).root));
    for (const g of w.groups) {
      for (const p of g.rows) places.get(p.id)!.root.hidden = !IS[show](p);
      groups.get(g.id)!.root.hidden = !g.rows.some(IS[show]);
    }
    LABELS.forEach(([id, label], i) => {
      const b = filters.children[i] as HTMLElement;
      write(b, `${label} ${all.filter(IS[id]).length}`);
      b.className = id === show ? "on" : "";
      b.setAttribute("aria-pressed", String(id === show));
    });
    for (const id of groups.keys()) if (!by.has(id)) groups.delete(id);
    const live = new Set(all.map((p) => p.id));
    for (const id of places.keys()) if (!live.has(id)) places.delete(id);
    return { now: w.now, places: w.places };
  }

  return { root, draw };
}
