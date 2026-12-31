/// <reference lib="dom" />
/**
 * "Au travail": the posts by the cause that stops them (messages/troubles.ts), each cause folded but the first; a
 * line for each post: its name, its crew of little people, "Voir".
 */
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { SEND_LABEL, type Trouble, troublesNow } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import { apart, button, crew, fold, grow, note, plural, stack } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { dress, fill, write } from "./common.ts";
import { workOf, type Workplace } from "./peopleModel.ts";
import type { Page } from "./peopleTab.ts";

interface Cause {
  key: string;
  title: string;
  /** The whole sentence, on hover. */
  tip: string;
  tone: "warn" | "bad" | "dim";
  /** Shown only with "Tous les postes". */
  calm: boolean;
  send: boolean;
  posts: Workplace[];
}

/** The posts by trouble, the gravest first; then those short of people, waiting, and at work. */
export function byCause(posts: Workplace[], troubles: Trouble[]): Cause[] {
  const left = new Map(posts.map((w) => [w.id, w])), out: Cause[] = [];
  const take = (ids: number[]) => ids.flatMap((id) => {
    const w = left.get(id);
    left.delete(id);
    return w ?? [];
  });
  for (const t of troubles) {
    const some = take(t.posts ?? t.ids);
    if (some.length) out.push({ key: t.nobody ? "nobody" : t.code, title: t.nobody ? "Personne au travail" : t.short ?? t.text.split(" → ")[0], tip: t.text, tone: t.level === "red" ? "bad" : t.level === "grey" ? "dim" : "warn", calm: t.level === "grey", send: !!t.nobody, posts: some });
  }
  const rest = (key: string, title: string, tone: Cause["tone"], calm: boolean, is: (w: Workplace) => boolean) => {
    const some = take([...left.values()].filter(is).map((w) => w.id));
    if (some.length) out.push({ key, title, tip: title, tone, calm, send: false, posts: some });
  };
  rest("short", "Il manque du monde", "warn", false, (w) => !w.why && w.now < w.wanted);
  rest("off", "À l'arrêt ou en attente", "dim", true, (w) => !!w.why);
  rest("work", "Au travail", "dim", true, () => true);
  return out;
}

interface Line {
  root: HTMLElement;
  name: HTMLElement;
  team: HTMLElement;
  best: HTMLElement;
  crew: string;
}

interface Group {
  root: HTMLElement;
  head: HTMLElement;
  flip: HTMLElement;
  text: HTMLElement;
  count: HTMLElement;
  rows: HTMLElement;
  send: HTMLButtonElement;
  posts: number[];
}

export function peopleWork(page: Page) {
  let all = false, order: string[] = [];
  const open = new Map<string, boolean>(), groups = new Map<string, Group>(), places = new Map<number, Line>();
  const every = button({ text: "Tous les postes", mini: true, data: { k: "work:all" }, press: () => (all = !all, page.redraw()) });
  const none = note("Aucun poste de travail encore."), list = stack();
  const root = stack(every, none, list);

  const go = (id: number) => {
    const p = page.host().state.placed.find((q) => q.id === id);
    if (p) page.host().look(centerOf(p).x, centerOf(p).y);
  };
  const ask = (id: number, n: number) => {
    page.host().act({ type: "configure", id, set: { crew: n } });
    page.redraw();
  };

  function groupOf(c: Cause, shown: boolean): Group {
    let g = groups.get(c.key);
    if (!g) {
      const text = h("b", {}), count = h("small", {}), rows = stack();
      const flip = fold(shown, c.title, () => (open.set(c.key, rows.hidden === true), page.redraw()), grow(text), count);
      // posts without anybody: the same button as everywhere
      const made: Group = { send: button({ text: SEND_LABEL, kind: "go", mini: true, data: { k: "work:send" }, press: () => (page.send(made.posts), page.redraw()) }), posts: [], head: apart(flip), flip, text, count, rows, root: h("div", { class: "ui-stack", dataset: { group: c.key } }) };
      made.head.append(made.send);
      made.root.append(made.head, rows);
      groups.set(c.key, g = made);
    }
    write(g.text, c.title);
    write(g.count, plural(c.posts.length, "poste"));
    dress(g.text, c.tone);
    g.flip.title = c.tip;
    g.flip.setAttribute("aria-expanded", String(shown));
    g.flip.setAttribute("aria-label", `${c.title}, ${plural(c.posts.length, "poste")}`);
    g.rows.hidden = !shown;
    g.send.hidden = !c.send;
    g.posts = c.posts.map((w) => w.id);
    return g;
  }

  function placeOf(w: Workplace, building: string): HTMLElement {
    let r = places.get(w.id);
    if (!r) {
      const name = h("span", { class: "ui-cut ui-grow" }), team = h("span", {});
      const best = button({ text: "Mieux faits", mini: true, title: "Mettre les mieux faits : échange des habitants, ceux dont le logement est de l'âge du métier viennent ici, aucune place ne reste vide", data: { k: `best:${w.id}` }, press: () => (page.host().act({ type: "bestCrew", id: w.id }), page.redraw()) });
      const see = button({ text: "Voir", mini: true, data: { k: `go:${w.id}` }, press: () => go(w.id) });
      places.set(w.id, r = { root: h("div", { class: "ui-row town-post", dataset: { place: String(w.id) } }, name, team, best, see), name, team, best, crew: "" });
    }
    write(r.name, w.name);
    r.best.hidden = !w.better;
    r.root.title = [building === w.name ? "" : building, w.why, w.away ? `${w.away} en pause` : "", w.age === null ? "" : `Métier de l'âge ${w.age}${w.now ? ` · logés au même âge : ${w.fit} / ${w.now}` : ""}`].filter(Boolean).join(" · ");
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
    const { state, rules } = page.host(), w = workOf(state, rules, page.say);
    const building = new Map(w.groups.flatMap((g) => g.rows.map((r) => [r.id, g.def.name] as const)));
    const causes = byCause(w.groups.flatMap((g) => g.rows), troublesNow(state, rules, page.say));
    const keys = causes.map((c) => c.key), by = new Map(causes.map((c) => [c.key, c]));
    order = sort || !order.length ? keys : [...order.filter((k) => by.has(k)), ...keys.filter((k) => !order.includes(k))];
    const seen = order.map((k) => by.get(k)!).filter((c) => all || !c.calm), first = seen[0]?.key;
    none.textContent = causes.length ? "Aucun poste bloqué." : "Aucun poste de travail encore.";
    none.hidden = !!seen.length;
    every.className = every.className.replace(/ on\b/, "") + (all ? " on" : "");
    every.setAttribute("aria-pressed", String(all));
    fill(list, order.map((k) => {
      const c = by.get(k)!, shown = open.get(k) ?? k === first, g = groupOf(c, shown);
      g.root.hidden = !seen.includes(c);
      fill(g.rows, c.posts.map((p) => placeOf(p, building.get(p.id)!)));
      return g.root;
    }));
    for (const k of groups.keys()) if (!by.has(k)) groups.delete(k);
    for (const id of places.keys()) if (!building.has(id)) places.delete(id);
    return { now: w.now, places: w.places };
  }

  return { root, draw };
}
