/// <reference lib="dom" />
/**
 * The tab "Habitants" of the town window: growth and needs, every work place with its − and +, and the people one by
 * one. It keeps its elements and only writes what changed, at most once a second: no line moves under the mouse, the
 * scroll and the focus stay. What it says: peopleModel.ts.
 */
import { say as sayOf } from "@iso-engine/game/rules.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import type { Citizen } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import type { Say } from "./model.ts";
import { filterPeople, groupPeople, memoryOf, townLine, type PeopleFilter, peopleOf, peopleTop, type Person, type WorkGroup, workOf, type Workplace } from "./peopleModel.ts";
import type { TownTabDef } from "./tabs.ts";

/** Milliseconds between two drawings, and without one after which the lists are sorted again (the tab was left). */
const EVERY = 900, LEFT = 3000;
const FILTERS: [PeopleFilter, string][] = [["all", "Tous"], ["free", "Sans travail"], ["far", "Logent loin"], ["unhappy", "Il leur manque"]];

const write = (e: HTMLElement, text: string) => {
  if (e.textContent !== text) e.textContent = text;
};
const dress = (e: HTMLElement, cls: string) => {
  if (e.className !== cls) e.className = cls;
};
/** Puts these children, only when they are not already the ones there. */
function fill(el: HTMLElement, list: HTMLElement[]): void {
  if (el.children.length === list.length && list.every((e, i) => el.children[i] === e)) return;
  el.replaceChildren(...list);
}

interface Row {
  root: HTMLElement;
  parts: Record<string, HTMLElement>;
}

export function peopleTab(clock: () => number = () => performance.now()): TownTabDef {
  // its elements are made when it is first shown
  let draw: TownTabDef["body"] | undefined;
  return { id: "habitants", label: "Habitants", body: (...a) => (draw ??= drawer(clock))(...a) };
}

function drawer(clock: () => number): TownTabDef["body"] {
  let host: WindowHost, again: () => void = () => {}, last = -Infinity, topKey = "", filter: PeopleFilter = "all", opened: number | null = null, openKey = "", order: number[] = [];
  const top = h("div", { class: "i2-town-col i2-people-top" }), work = h("div", { class: "i2-people-work" }), list = h("div", { class: "i2-people-list" });
  const workTitle = h("h3", {}), workNone = h("p", { class: "i2-town-small" }, "Aucun poste de travail encore."), none = h("p", { class: "i2-town-small" }, "Personne ici.");
  const chips = h("div", { class: "i2-town-chips" });
  const figures = h("p", { class: "i2-town-small i2-people-figures" });
  const root = h("div", { class: "i2-people" },
    figures,
    h("div", { class: "i2-people-side" }, top, h("div", { class: "i2-town-col" }, h("h3", {}, "Un par un"), chips, none, list)),
    h("div", { class: "i2-town-col" }, workTitle, workNone, work));
  const groups = new Map<number, Row>(), places = new Map<number, Row & { wanted: number }>(), people = new Map<number, Row>();
  const heads = new Map<string, HTMLElement>();
  // what the opened one remembers, under its line
  const memory = h("div", { class: "i2-people-need i2-people-past" });
  let shownFilter: PeopleFilter | null = null;
  const say: Say = (code, vars) => sayOf(host.rules, code, vars);
  const redraw = () => (last = -Infinity, again());

  const go = (id: number) => {
    const p = host.state.placed.find((q) => q.id === id);
    if (p) host.look(centerOf(p).x, centerOf(p).y);
  };
  const crew = (id: number, by: number) => {
    host.act({ type: "configure", id, set: { crew: places.get(id)!.wanted + by } });
    redraw();
  };

  function drawTop(): void {
    const t = peopleTop(host.state, host.rules), key = JSON.stringify(t);
    if (key === topKey) return;
    topKey = key;
    top.replaceChildren(
      h("div", { class: "i2-people-count" }, h("b", {}, `${t.people} / ${t.beds}`), h("span", {}, `habitants / lits · ${t.free} sans travail`)),
      h("p", { class: t.grows ? "good" : "lack" }, t.growth),
      ...(t.homeless ? [h("p", { class: "lack" }, t.homeless)] : []),
      ...t.gauges.map((g) => h("div", { class: "i2-people-need", dataset: { need: g.id } },
        h("div", { class: "head" }, h("b", {}, g.label), h("span", { class: `i2-bar${(g.share ?? 1) >= 0.995 ? " full" : ""}` }, h("i", { style: { width: `${Math.round((g.share ?? 1) * 100)}%` } }))),
        h("span", {}, g.text), ...(g.cost ? [h("small", {}, g.cost)] : []), ...(g.todo ? [h("span", { class: "lack" }, g.todo)] : []))),
      ...t.kinds.map((k) => h("div", { class: "i2-people-need", dataset: { kind: k.id } },
        h("div", { class: "head" }, h("b", {}, k.text), h("span", { class: k.lacks.length ? "lack" : "good" }, k.lacks.length ? "bonus en sommeil" : "contents")),
        ...(k.lacks.length ? [h("span", { class: "lack" }, `Il manque ${k.lacks.join(", ")}.`)] : []),
        h("small", {}, `${k.lacks.length ? "Contents, ils donnent" : "Ils donnent"} ${k.bonus}.`))));
  }

  function groupRow(g: WorkGroup): Row {
    let r = groups.get(g.id);
    if (!r) {
      const count = h("span", { class: "count" }), rows = h("div", { class: "rows" });
      const see = h("button", { type: "button", dataset: { k: `go:${g.id}` }, onclick: () => go(g.id) }, "Y aller");
      r = { root: h("div", { dataset: { group: String(g.id) } }, h("div", { class: "head" }, h("img", { class: "i2-town-pic", attrs: { src: buildIconUrl(g.def), alt: "" } }), h("b", {}, g.def.name), count, see), rows), parts: { count, rows } };
      groups.set(g.id, r);
    }
    dress(r.root, `i2-people-group${g.short ? " short" : ""}${g.def.grows ? "" : " one"}`);
    write(r.parts.count, g.short ? `il en manque ${g.short}` : `${g.now} / ${g.places}`);
    fill(r.parts.rows, g.rows.map((w) => placeRow(w)));
    return r;
  }

  function placeRow(w: Workplace): HTMLElement {
    let r = places.get(w.id);
    if (!r) {
      const name = h("b", {}, w.name), why = h("small", {}), n = h("b", { class: "n" });
      const step = (by: number, label: string, title: string) => h("button", { type: "button", title, attrs: { "aria-label": `${title} : ${w.name}` }, dataset: { k: `crew:${w.id}:${by}` }, onclick: () => crew(w.id, by) }, label);
      const less = step(-1, "−", "Un travailleur de moins"), more = step(1, "+", "Un travailleur de plus");
      const fit = h("small", {}), best = h("button", { type: "button", title: "Échange des habitants : ceux dont le logement est de l'âge du métier viennent ici, aucune place ne reste vide", dataset: { k: `best:${w.id}` }, onclick: () => (host.act({ type: "bestCrew", id: w.id }), redraw()) }, "Mettre les mieux faits");
      const age = h("span", { class: "age" }, fit, best);
      r = { wanted: 0, root: h("div", { class: "i2-people-place", dataset: { place: String(w.id) } }, h("span", { class: "who" }, name, why), less, n, more, age), parts: { why, n, less, more, age, fit, best } };
      places.set(w.id, r);
    }
    r.wanted = w.wanted;
    // a long reason takes the whole width under the buttons: it is never cut
    dress(r.root, `i2-people-place${w.why.length > 24 ? " long" : ""}`);
    const word = w.why || (w.away ? `${w.away} en pause` : w.now ? "Au travail" : "");
    write(r.parts.why, word);
    r.parts.why.title = word;
    dress(r.parts.why, w.why ? "lack" : "");
    write(r.parts.n, `${w.now} / ${w.wanted}`);
    write(r.parts.fit, w.age === null ? "" : `Métier de l'âge ${w.age}${w.now ? ` · logés au même âge : ${w.fit} / ${w.now}` : ""}`);
    r.parts.age.hidden = w.age === null;
    r.parts.best.hidden = !w.better;
    r.parts.n.title = `${w.now} au travail, ${w.wanted} demandés, ${w.places} places`;
    (r.parts.less as HTMLButtonElement).disabled = w.off || w.wanted <= 0;
    (r.parts.more as HTMLButtonElement).disabled = w.off || w.wanted >= w.places;
    return r.root;
  }

  function drawWork(sort: boolean): void {
    const w = workOf(host.state, host.rules, say), ids = w.groups.map((g) => g.id);
    // the order stays while one looks: what is new comes last, and it is sorted when the tab opens
    order = sort ? ids : [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))];
    const by = new Map(w.groups.map((g) => [g.id, g]));
    write(workTitle, `Travail : ${w.now} / ${w.places} places, ${w.open} ${w.open > 1 ? "libres" : "libre"}`);
    workNone.hidden = !!ids.length;
    fill(work, order.map((id) => groupRow(by.get(id)!).root));
    for (const id of groups.keys()) if (!by.has(id)) groups.delete(id);
    const live = new Set(w.groups.flatMap((g) => g.rows.map((r) => r.id)));
    for (const id of places.keys()) if (!live.has(id)) places.delete(id);
  }

  function personRow(p: Person, said: boolean): HTMLElement {
    let r = people.get(p.id);
    if (!r) {
      const name = h("b", {}), trade = h("small", {}), why = h("small", {}), better = h("small", { class: "good" }), bonus = h("b", { class: "bonus" }), doing = h("span", {}), lack = h("small", { class: "lack" });
      const now = h("span", { class: "who now" }, doing, lack);
      const root = h("button", { type: "button", class: "i2-people-one", title: "Aller le voir", dataset: { k: `man:${p.id}`, man: String(p.id) }, onclick: () => {
        const z = host.state.citizens.find((q) => q.id === p.id);
        if (z) host.look(z.x, z.y);
        opened = opened === p.id ? null : p.id;
        redraw();
      } }, h("span", { class: "who" }, name, trade, why, better), bonus, now);
      r = { root, parts: { name, trade, why, better, bonus, doing, lack, now } };
      people.set(p.id, r);
    }
    write(r.parts.name, p.name);
    write(r.parts.trade, `${p.kind} · ${p.trade} · ${p.home}`);
    write(r.parts.better, p.better ? `Travaillerait mieux à : ${p.better}` : "");
    write(r.parts.bonus, p.bonus);
    write(r.parts.why, p.bonusWhy && `Bonus : ${p.bonusWhy}`);
    // the line over the group has said the reason, or what is lacked
    const doing = p.doing === p.stop ? "" : p.doing, lack = said || !p.lacks.length ? "" : `Il manque ${p.lacks.join(", ")}`;
    write(r.parts.doing, doing);
    write(r.parts.lack, lack);
    r.parts.now.hidden = !doing && !lack;
    r.root.title = `${p.kind} · ${p.trade} · ${p.home}. ${p.doing}. Toucher : aller le voir`;
    return r.root;
  }

  /** The card of the opened one, written only when it changes. */
  function drawMemory(z: Citizen): HTMLElement {
    const m = memoryOf(host.state, host.rules, z), key = JSON.stringify([z.id, m]);
    if (key === openKey) return memory;
    openKey = key;
    const bar = (share: number) => h("span", { class: "i2-bar" }, h("i", { style: { width: `${Math.round(share * 100)}%` } }));
    const lines = (title: string, list: string[]) => list.length ? [h("div", { class: "part" }, h("b", {}, title), ...list.map((x) => h("span", {}, x)))] : [];
    memory.replaceChildren(...(!m ? [h("span", {}, "Aucun souvenir pour l'instant.")] : [
      h("div", { class: "head" }, h("b", {}, `Humeur ${m.mood}`), bar(m.mood / 100)),
      h("span", {}, m.trip),
      ...(m.way ? [h("small", {}, m.way)] : []),
      ...(m.day.length ? [h("div", { class: "day" }, ...m.day.map((d, i) => h("i", { class: `s${i}`, title: d.word, style: { width: `${d.share * 100}%` } }))),
        h("div", { class: "legend" }, ...m.day.map((d, i) => h("small", { class: `s${i}` }, `${d.word} ${Math.round(d.share * 100)} %`)))] : []),
      ...lines("Derniers gestes", m.deeds),
      ...lines("Croisés", m.met),
    ]));
    return memory;
  }

  function headRow(key: string, title: string, n: number, bad: boolean): HTMLElement {
    let e = heads.get(key);
    if (!e) heads.set(key, e = h("p", { dataset: { why: key } }));
    dress(e, `i2-people-why${bad ? " lack" : ""}`);
    write(e, `${title.replace(/\.$/, "")} (${n})`);
    return e;
  }

  function drawPeople(): void {
    const all = peopleOf(host.state, host.rules, say);
    if (!chips.children.length) {
      chips.append(...FILTERS.map(([id]) => h("button", { type: "button", dataset: { k: `who:${id}`, who: id }, onclick: () => (filter = id, redraw()) })));
    }
    FILTERS.forEach(([id, label], i) => {
      const b = chips.children[i] as HTMLElement;
      write(b, `${label} (${filterPeople(all, id).length})`);
      dress(b, id === filter ? "on" : "");
    });
    const shown = filterPeople(all, filter), groups = groupPeople(shown);
    none.hidden = !!shown.length;
    const rows = groups.flatMap((g) => [
      // "all is well" is only said to part them from the others
      ...(g.bad || groups.length > 1 ? [headRow(g.key, g.title, g.people.length, g.bad)] : []),
      ...g.people.flatMap((p) => {
        const row = personRow(p, g.bad && !p.stop), z = p.id === opened ? host.state.citizens.find((q) => q.id === p.id) : undefined;
        return z ? [row, drawMemory(z)] : [row];
      }),
    ]);
    // a line does not move under the mouse: the groups are made again when it leaves, or when somebody comes or goes
    const there = [...list.children] as HTMLElement[], men = rows.filter((e) => e.dataset.man);
    const same = there.filter((e) => e.dataset.man).length === men.length && men.every((e) => there.includes(e));
    if (filter !== shownFilter || !same || rows.includes(memory) !== there.includes(memory) || (rows.includes(memory) && rows.indexOf(memory) !== there.indexOf(memory)) || !list.matches?.(":hover")) fill(list, rows);
    shownFilter = filter;
    const live = new Set(all.map((p) => p.id)), keys = new Set(groups.map((g) => g.key));
    for (const id of people.keys()) if (!live.has(id)) people.delete(id);
    for (const key of heads.keys()) if (!keys.has(key)) heads.delete(key);
  }

  return (now, redo) => {
    host = now;
    again = redo;
    const at = clock();
    if (at - last < EVERY) return [root];
    const sort = (at - last > LEFT && last !== -Infinity) || !order.length;
    last = at;
    write(figures, townLine(host.state));
    figures.hidden = !figures.textContent;
    drawTop();
    drawWork(sort);
    drawPeople();
    return [root];
  };
}
