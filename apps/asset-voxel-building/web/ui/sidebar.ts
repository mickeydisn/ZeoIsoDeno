/// <reference lib="dom" />
/**
 * Left column: the looks (name, its building) and the kits (name, archetype).
 * A dirty dot marks unsaved changes. The look shown while a kit is selected stays marked.
 */
import { h } from "../../../../libs/web/dom.ts";
import type { Selection } from "../types.ts";
import type { VoxelBuildingApp } from "../app.ts";

export interface SidebarHooks {
  select(s: Selection): void;
  app: VoxelBuildingApp;
}

const dot = (
  on: boolean,
) => (on
  ? h("span", { class: "dirty-dot", attrs: { title: "unsaved changes" } })
  : null);

export class Sidebar {
  constructor(
    private looksEl: HTMLElement,
    private kitsEl: HTMLElement,
    private hooks: SidebarHooks,
  ) {}

  render(): void {
    const app = this.hooks.app, sel = app.sel, shown = app.lookName();
    const lookItems = [...app.looks].map(([name, e]) => {
      const active = sel?.kind === "look" && sel.look === name;
      const item = h(
        "div",
        {
          class: `menu-item${
            active ? " is-active" : name === shown ? " is-current" : ""
          }`,
          attrs: { title: e.conf.description || `${name}: ${e.conf.building}` },
        },
        h("span", { class: "name" }, name),
        dot(app.lookDirty(name)),
        h(
          "span",
          { class: "vb-row-note" },
          e.conf.building === name ? "" : e.conf.building,
        ),
      );
      item.addEventListener(
        "click",
        () => this.hooks.select({ kind: "look", look: name }),
      );
      if (active) {
        queueMicrotask(() => item.scrollIntoView({ block: "nearest" }));
      }
      return item;
    });
    this.looksEl.replaceChildren(
      ...(lookItems.length
        ? lookItems
        : [h("p", { class: "empty" }, "No look yet: New look.")]),
    );

    const kitItems = [...app.kits].map(([name, e]) => {
      const active = sel?.kind === "kit" && sel.kit === name;
      const users = app.kitUsers(name).length;
      const item = h(
        "div",
        {
          class: `menu-item${active ? " is-active" : ""}`,
          attrs: {
            title: `${e.conf.description || name}\nused by ${users} look(s)`,
          },
        },
        h("span", { class: "name" }, name),
        dot(app.kitDirty(name)),
        h("span", { class: "vb-row-note" }, e.conf.archetype),
      );
      item.addEventListener(
        "click",
        () => this.hooks.select({ kind: "kit", kit: name }),
      );
      if (active) {
        queueMicrotask(() => item.scrollIntoView({ block: "nearest" }));
      }
      return item;
    });
    this.kitsEl.replaceChildren(...kitItems);

    // Live summaries in the section titles: count, and how many are unsaved.
    const hint = (id: string, n: number, word: string, dirty: number) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = `${n} ${word}${n === 1 ? "" : "s"}${
        dirty ? ` · ${dirty} unsaved` : ""
      }`;
      el.classList.toggle("warn", dirty > 0);
    };
    hint(
      "lookHint",
      app.looks.size,
      "look",
      [...app.looks.keys()].filter((n) => app.lookDirty(n)).length,
    );
    hint(
      "kitHint",
      app.kits.size,
      "kit",
      [...app.kits.keys()].filter((n) => app.kitDirty(n)).length,
    );
  }
}
