/// <reference lib="dom" />
/**
 * The tab "Habitants" of the town window: the needs, then the work places, the people one by one, or what the kinds of
 * inhabitants want. It keeps its elements and only writes what changed, at most once a second: no line moves under the
 * mouse, the scroll and the focus stay. What it says: peopleModel.ts.
 */
import { say as sayOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, choices, cols, pickButton, say as line, stack, table } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { Keeper, write } from "./common.ts";
import type { Say } from "./model.ts";
import { peopleTop } from "./peopleModel.ts";
import { peopleList } from "./peopleList.ts";
import { peopleWork } from "./peopleWork.ts";
import type { TownTabDef } from "./tabs.ts";

/** Milliseconds between two drawings, and without one after which the lists are sorted again (the tab was left). */
const EVERY = 900, LEFT = 3000;
type View = "work" | "people" | "wants";
const PICTURE = { food: "food", sleep: "sleep", warmth: "warmth", seats: "home" } as const;
const WANTS = "calc(110 * var(--u)) minmax(0, 1fr) minmax(0, 1fr)";

/** What a part of the tab needs from it. */
export interface Page {
  host(): WindowHost;
  say: Say;
  redraw(): void;
  /** "Envoyer du monde". */
  send(ids: number[]): void;
}

export function peopleTab(clock: () => number = () => performance.now(), send: (ids: number[]) => void = () => {}): TownTabDef {
  // its elements are made when it is first shown
  let draw: TownTabDef["body"] | undefined;
  return { id: "habitants", label: "Habitants", body: (...a) => (draw ??= drawer(clock, send))(...a) };
}

function drawer(clock: () => number, send: (ids: number[]) => void): TownTabDef["body"] {
  let host: WindowHost, again: () => void = () => {}, last = -Infinity, view: View = "work", need = "";
  const page: Page = { host: () => host, say: (code, vars) => sayOf(host.rules, code, vars), redraw: () => (last = -Infinity, again()), send };
  const work = peopleWork(page), people = peopleList(page), keeper = new Keeper();
  const needs = stack(), wants = stack();
  const views = choices<View>([{ id: "work", label: "Travail" }, { id: "people", label: "Habitants" }, { id: "wants", label: "Ce qu'ils veulent" }], view, (id) => (view = id, page.redraw()), "view");
  const root = stack(needs, views, work.root, people.root, wants);

  function drawNeeds(t: ReturnType<typeof peopleTop>): void {
    const shown = t.gauges.find((g) => g.id === need) ?? [...t.gauges].sort((a, b) => (a.share ?? 1) - (b.share ?? 1))[0];
    keeper.part(needs, [t.gauges, shown?.id], () => !shown ? [] : [
      cols(t.gauges.length, ...t.gauges.map((g) => {
        const part = g.share ?? 1, tone = part >= 0.995 ? "ok" : part < 0.5 ? "bad" : "gold";
        return pickButton({ class: g.id === shown.id ? "on" : "", dataset: { k: `need:${g.id}`, need: g.id }, onclick: () => (need = g.id, page.redraw()) },
          h("div", { class: "ui-row" }, icon(PICTURE[g.id as keyof typeof PICTURE] ?? "info"), h("span", { class: "ui-grow" }, g.label), h("b", { class: tone }, `${Math.round(part * 100)} %`)),
          bar(part, g.label, tone));
      })),
      line(shown.text, [shown.todo, shown.cost].filter(Boolean).join(" ")),
    ]);
    keeper.part(wants, t.kinds, () => [
      table(WANTS, ["Qui", "Il leur manque", "Contents, ils donnent"], ...t.kinds.map((k) => h("div", { dataset: { kind: k.id } },
        h("b", {}, k.text), h("span", { class: k.lacks.length ? "gold" : "dim" }, k.lacks.join(", ") || "rien"), h("span", { class: "dim" }, `${k.bonus}.`)))),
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
    write(a, `Travail ${w.now} / ${w.places}`);
    write(b, `Habitants ${t.people}`);
    for (const e of [...views.children] as HTMLElement[]) {
      e.className = e.dataset.view === view ? "on" : "";
      e.setAttribute("aria-pressed", String(e.dataset.view === view));
    }
    work.root.hidden = view !== "work";
    people.root.hidden = view !== "people";
    wants.hidden = view !== "wants";
    return [root];
  };
}
