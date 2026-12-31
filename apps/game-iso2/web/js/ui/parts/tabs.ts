/// <reference lib="dom" />
/** The tabs under the title of a building's window: one at a time, chosen and scrolled as the player left it. */
import { h } from "../../../../../../libs/web/dom.ts";
import { tabBar } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { anchor, morph } from "../shell/steady.ts";
import type { Ui } from "./win.ts";

export interface Tab {
  id: string;
  label: string;
  /** Built only when it is the one shown. */
  body(): HTMLElement[];
}

/** Ids of tabs that are gone: who asks for one gets the tab that holds it now. */
const MOVED: Record<string, string> = { inventaire: "reserve", filtres: "reserve", commerce: "echanges", trains: "transport", monument: "recherche" };

export class Tabs {
  private scroll = new Map<string, number>();
  private shown = "";

  /** What a window just opened comes back to: the first tab of `prefer` it has, scrolled as `restore` says. */
  private back: { prefer: string[]; restore?: { tab: string; top: number } } = { prefer: [] };

  get current(): string {
    return this.shown;
  }

  reset(back: Tabs["back"] = { prefer: [] }): void {
    this.scroll.clear();
    this.shown = "";
    this.back = back;
  }

  /** `after`: under the tab, whatever its name; `around`: what else of the window changes with it. */
  draw(box: HTMLElement, list: Tab[], ui: Ui, redraw: () => void, after: HTMLElement[] = [], around?: () => void): void {
    const was = this.shown;
    if (was) this.scroll.set(was, box.scrollTop);
    const named = (id: string) => list.find((t) => t.id === id) ?? list.find((t) => t.id === MOVED[id]);
    const tab = (ui.tab ? [ui.tab] : this.back.prefer).map(named).find((t) => !!t) ?? list[0];
    if (!tab) return void box.replaceChildren();
    ui.tab = this.shown = tab.id;
    if (!was && this.back.restore?.tab === tab.id) this.scroll.set(tab.id, this.back.restore.top);
    const same = was === tab.id && box.childNodes.length > 0, keep = same ? anchor(box) : null;
    const focus = globalThis.document?.activeElement as HTMLElement | null | undefined;
    const mark = focus && box.contains(focus) ? markOf(focus) : null;
    // a single tab needs no bar
    const bar = list.length < 2 ? [] : [tabBar(list, tab.id, (id) => {
      ui.tab = id;
      redraw();
    })];
    const next = [...bar, h("div", { class: "ui-stack", dataset: { panel: tab.id }, attrs: { role: "tabpanel", "aria-label": tab.label } }, ...tab.body()), ...after];
    if (same) morph(box, next);
    else box.replaceChildren(...next);
    around?.();
    if (keep) keep();
    else box.scrollTop = this.scroll.get(tab.id) ?? 0;
    // the button that had the keyboard was made again: it takes it back
    // the arrows of the keyboard chose another tab: it takes the keyboard
    if (focus?.dataset.tab && box.contains(focus) && focus.dataset.tab !== tab.id) box.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus();
    if (mark && !box.contains(focus!)) [...box.querySelectorAll<HTMLElement>("button")].find((b) => markOf(b) === mark)?.focus();
  }
}

/** What tells a button apart from one drawing to the next. */
export const markOf = (e: HTMLElement): string => `${e.dataset.focus ?? `${JSON.stringify({ ...e.dataset })}|${e.getAttribute("aria-label") ?? e.textContent}`}|${(e.closest("[data-part]") as HTMLElement | null)?.dataset.part ?? ""}`;
