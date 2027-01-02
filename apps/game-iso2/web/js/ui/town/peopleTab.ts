/// <reference lib="dom" />
/**
 * The tab "Habitants" of the town window: the four needs (one opened says its sentence and who lacks it), what the
 * kinds of inhabitants want, then the people at work or one by one. It keeps its elements and only writes what
 * changed, at most once a second: no line moves under the mouse. What it says: peopleModel.ts.
 */
import { say as sayOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, button, choices, cols, fold, grow, pickButton, say as line, stack, table } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { Keeper, write } from "./common.ts";
import type { Say } from "./model.ts";
import { type Gauge, peopleOf, peopleTop } from "./peopleModel.ts";
import { peopleList } from "./peopleList.ts";
import { peopleWork } from "./peopleWork.ts";
import type { TownTabDef } from "./tabs.ts";

/** Milliseconds between two drawings, and without one after which the lists are sorted again (the tab was left). */
const EVERY = 900, LEFT = 3000;
/** The names shown under a need before "and N others". */
const NAMED = 6;
type View = "work" | "people";
const PICTURE = { food: "food", sleep: "sleep", warmth: "warmth", seats: "home" } as const;
const WANTS = "calc(110 * var(--u)) minmax(0, 1fr) minmax(0, 1fr)";
/** What a person lacks, as peopleModel says it, by need. */
const LACKS: Partial<Record<Gauge["id"], string[]>> = { food: ["à manger"], sleep: ["une maison près du travail", "du sommeil"] };

/** What a part of the tab needs from it. */
export interface Page {
  host(): WindowHost;
  say: Say;
  redraw(): void;
  /** "Envoyer du monde". */
  send(ids: number[]): void;
}

export function peopleTab(clock: () => number = () => performance.now(), send: (ids: number[]) => void = () => {}, words?: Say): TownTabDef {
  // its elements are made when it is first shown
  let draw: TownTabDef["body"] | undefined;
  return { id: "habitants", label: "Habitants", body: (...a) => (draw ??= drawer(clock, send, words))(...a) };
}

function drawer(clock: () => number, send: (ids: number[]) => void, words?: Say): TownTabDef["body"] {
  let host: WindowHost, again: () => void = () => {}, last = -Infinity, view: View = "work", wanting = false;
  /** The need opened; null: the worst one; "": none. */
  let need: string | null = null;
  const page: Page = { host: () => host, say: words ?? ((code, vars) => sayOf(host.rules, code, vars)), redraw: () => (last = -Infinity, again()), send };
  const work = peopleWork(page), people = peopleList(page), keeper = new Keeper();
  const needs = stack(), wants = stack();
  const views = choices<View>([{ id: "work", label: "Au travail" }, { id: "people", label: "Habitants" }], view, (id) => (view = id, page.redraw()), "view");
  const root = stack(needs, wants, views, work.root, people.root);

  /** Who lacks the need: a few names that lead to them, and the list of all of them. */
  function whoLacks(id: Gauge["id"]): HTMLElement | null {
    const lacks = LACKS[id];
    if (!lacks) return null;
    const who = peopleOf(host.state, host.rules, page.say).filter((p) => p.lacks.some((l) => lacks.includes(l)));
    if (!who.length) return null;
    const look = (man: number) => {
      const z = host.state.citizens.find((q) => q.id === man);
      if (z) host.look(z.x, z.y);
    };
    return h("div", { class: "ui-row wrap town-lacks" }, h("small", {}, "Qui :"),
      ...who.slice(0, NAMED).map((p) => button({ text: p.name, kind: "link", data: { k: `lacks:${p.id}` }, press: () => look(p.id) })),
      who.length > NAMED ? button({ text: `Voir les ${who.length}`, mini: true, data: { k: "lacks:all" }, press: () => (people.show("unhappy"), view = "people", page.redraw()) }) : null);
  }

  function drawNeeds(t: ReturnType<typeof peopleTop>): void {
    const worst = [...t.gauges].filter((g) => (g.share ?? 1) < 0.995).sort((a, b) => (a.share ?? 1) - (b.share ?? 1))[0];
    const shown = t.gauges.find((g) => g.id === (need ?? worst?.id));
    const who = shown ? whoLacks(shown.id) : null;
    keeper.part(needs, [t.gauges, shown?.id, who?.textContent], () => [
      ...(t.gauges.length ? [cols(t.gauges.length, ...t.gauges.map((g) => {
        const part = g.share ?? 1, tone = part >= 0.995 ? "ok" : part < 0.5 ? "bad" : "warn", on = g.id === shown?.id;
        return pickButton({ class: on ? "on" : "", dataset: { k: `need:${g.id}`, need: g.id }, onclick: () => (need = on ? "" : g.id, page.redraw()) },
          h("div", { class: "ui-row" }, icon(PICTURE[g.id as keyof typeof PICTURE] ?? "info"), h("span", { class: "ui-grow" }, g.label), h("b", { class: tone }, `${Math.round(part * 100)} %`)),
          bar(part, g.label, tone));
      }))] : []),
      ...(shown ? [line(shown.text, [shown.todo, shown.cost].filter(Boolean).join(" ")), ...(who ? [who] : [])] : []),
    ]);
    const label = "Ce qu'ils veulent";
    keeper.part(wants, [wanting, t.kinds], () => !t.kinds.length ? [] : [
      fold(wanting, label, () => (wanting = !wanting, page.redraw()), grow(label)),
      ...(wanting ? [table(WANTS, ["Qui", "Il leur manque", "Contents, ils donnent"], ...t.kinds.map((k) => h("div", { dataset: { kind: k.id } },
        h("b", {}, k.text), h("span", { class: k.lacks.length ? "warn" : "dim" }, k.lacks.join(", ") || "rien"), h("span", { class: "dim" }, `${k.bonus}.`))))] : []),
    ]);
  }

  return (now, redo) => {
    host = now;
    again = redo;
    const at = clock();
    if (at - last < EVERY) return [root];
    const sort = at - last > LEFT && last !== -Infinity;
    last = at;
    const t = peopleTop(host.state, host.rules);
    drawNeeds(t);
    const w = work.draw(sort);
    people.draw();
    const [a, b] = [...views.children] as HTMLElement[];
    write(a, `Au travail ${w.now} / ${w.places}`);
    write(b, `Habitants ${t.people}`);
    for (const e of [...views.children] as HTMLElement[]) {
      e.className = e.dataset.view === view ? "on" : "";
      e.setAttribute("aria-pressed", String(e.dataset.view === view));
    }
    work.root.hidden = view !== "work";
    people.root.hidden = view !== "people";
    return [root];
  };
}
