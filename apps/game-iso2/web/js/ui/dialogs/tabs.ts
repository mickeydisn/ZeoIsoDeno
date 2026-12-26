/// <reference lib="dom" />
/** The tabs under the title of a building's window: one at a time, chosen and scrolled as the player left it. */
import { h } from "../../../../../../libs/web/dom.ts";
import { anchor, morph } from "../shell/steady.ts";
import type { Ui } from "./win.ts";

export interface Tab {
  id: string;
  label: string;
  /** Built only when it is the one shown. */
  body(): HTMLElement[];
}

export class Tabs {
  private scroll = new Map<string, number>();
  private shown = "";

  reset(): void {
    this.scroll.clear();
    this.shown = "";
  }

  /** `after`: under the tab, whatever its name; `around`: what else of the window changes with it. */
  draw(box: HTMLElement, list: Tab[], ui: Ui, redraw: () => void, after: HTMLElement[] = [], around?: () => void): void {
    const was = this.shown;
    if (was) this.scroll.set(was, box.scrollTop);
    const tab = list.find((t) => t.id === ui.tab) ?? list[0];
    if (!tab) return void box.replaceChildren();
    ui.tab = this.shown = tab.id;
    const same = was === tab.id && box.childNodes.length > 0, keep = same ? anchor(box) : null;
    const focus = globalThis.document?.activeElement as HTMLElement | null | undefined;
    const mark = focus && box.contains(focus) ? markOf(focus) : null;
    const go = (id: string) => {
      ui.tab = id;
      redraw();
    };
    const step = (e: KeyboardEvent, i: number) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      e.stopPropagation();
      go(list[(i + by + list.length) % list.length].id);
      box.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus();
    };
    const bar = h("div", { class: "i2-tabbar", attrs: { role: "tablist" } }, ...list.map((t, i) =>
      h("button", { type: "button", class: t === tab ? "on" : "", dataset: { tab: t.id }, attrs: { role: "tab", "aria-selected": String(t === tab) }, onclick: () => go(t.id), onkeydown: (e: KeyboardEvent) => step(e, i) }, t.label)));
    const next = [bar, h("div", { class: "i2-panel-tab", dataset: { panel: tab.id }, attrs: { role: "tabpanel", "aria-label": tab.label } }, ...tab.body()), ...after];
    if (same) morph(box, next);
    else box.replaceChildren(...next);
    around?.();
    if (keep) keep();
    else box.scrollTop = this.scroll.get(tab.id) ?? 0;
    // the button that had the keyboard was made again: it takes it back
    if (mark && !box.contains(focus!)) [...box.querySelectorAll<HTMLElement>("button")].find((b) => markOf(b) === mark)?.focus();
  }
}

/** What tells a button apart from one drawing to the next. */
const markOf = (e: HTMLElement): string => `${e.dataset.focus ?? `${JSON.stringify({ ...e.dataset })}|${e.getAttribute("aria-label") ?? e.textContent}`}|${(e.closest("[data-part]") as HTMLElement | null)?.dataset.part ?? ""}`;
