/// <reference lib="dom" />
/**
 * Left column: the sheets (a folder each, its rows inside: label and model)
 * and the models (name, archetype). A dirty dot marks unsaved changes.
 */
import { h, rememberFolders } from "../../../../libs/web/dom.ts";
import type { Selection } from "../types.ts";
import type { VoxelEnvApp } from "../app.ts";

export interface SidebarHooks {
  select(s: Selection): void;
  app: VoxelEnvApp;
}

const dot = (
  on: boolean,
) => (on
  ? h("span", { class: "dirty-dot", attrs: { title: "unsaved changes" } })
  : null);

export class Sidebar {
  private open: Map<string, boolean>;

  constructor(
    private sheetsEl: HTMLElement,
    private modelsEl: HTMLElement,
    private hooks: SidebarHooks,
  ) {
    this.open = rememberFolders(sheetsEl);
  }

  /** Live hints of the two sections: counts, and how many are unsaved (warning colour). */
  private refreshHints(): void {
    const app = this.hooks.app;
    const set = (id: string, base: string, dirty: number) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = dirty ? `${base}, ${dirty} unsaved` : base;
      el.classList.toggle("warn", dirty > 0);
    };
    set(
      "sheetHint",
      `${app.sheets.size} sheets`,
      [...app.sheets.keys()].filter((n) => app.sheetDirty(n)).length,
    );
    set(
      "modelHint",
      `${app.models.size} models`,
      [...app.models.keys()].filter((n) => app.modelDirty(n)).length,
    );
  }

  render(): void {
    const app = this.hooks.app, sel = app.sel;
    this.refreshHints();
    const sheetItems = [...app.sheets].map(([name, e]) => {
      const current = sel?.kind === "row" && sel.sheet === name;
      const rows = e.conf.rows.map((r, i) => {
        const active = current && sel.kind === "row" && sel.row === i;
        const item = h(
          "div",
          {
            class: `menu-item${active ? " is-active" : ""}`,
            attrs: { title: `${r.label}: model ${r.model}, seed ${r.seed}` },
          },
          h("span", { class: "name" }, r.label.replace(/^vox_/, "")),
          h("span", { class: "venv-row-model" }, r.model),
        );
        item.addEventListener(
          "click",
          () => this.hooks.select({ kind: "row", sheet: name, row: i }),
        );
        if (active) {
          queueMicrotask(() => item.scrollIntoView({ block: "nearest" }));
        }
        return item;
      });
      const details = h(
        "details",
        {
          class: `folder${current ? " is-current" : ""}`,
          dataset: { folder: name },
        },
        h(
          "summary",
          null,
          h("span", { class: "name" }, name),
          h("span", { class: "count" }, String(e.conf.rows.length)),
          dot(app.sheetDirty(name)),
        ),
        h("div", { class: "folder-items" }, ...rows),
      );
      details.open = this.open.get(name) ?? current;
      return details;
    });
    this.sheetsEl.replaceChildren(
      ...(sheetItems.length ? sheetItems : [
        h(
          "p",
          { class: "empty" },
          "No sheet in iso-config/asset-voxel-env/sheets/.",
        ),
      ]),
    );

    const shown = app.modelName();
    const modelItems = [...app.models].map(([name, e]) => {
      const item = h(
        "div",
        {
          class: `menu-item${
            sel?.kind === "model" && sel.model === name
              ? " is-active"
              : name === shown
              ? " is-current"
              : ""
          }`,
          attrs: { title: e.conf.description || name },
        },
        h("span", { class: "name" }, name),
        dot(app.modelDirty(name)),
        h("span", { class: "venv-row-model" }, e.conf.archetype),
      );
      item.addEventListener(
        "click",
        () => this.hooks.select({ kind: "model", model: name }),
      );
      return item;
    });
    this.modelsEl.replaceChildren(...modelItems);
  }
}
