/// <reference lib="dom" />
/**
 * Left column: one tree. A folder per kind (trees, plants, rocks), the
 * archetypes inside, their models; the model shown opens its sheets under it,
 * each with a box: on or off in the game. A dirty dot marks unsaved changes.
 */
import { exportLink } from "../../../../libs/web/exportPanel.ts";
import { h, rememberFolders } from "../../../../libs/web/dom.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import type { CodeSheet } from "../games.ts";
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
  private shownKind: string | null = null;

  constructor(private root: HTMLElement, private hooks: SidebarHooks) {
    this.open = rememberFolders(root);
  }

  /** Live hint: counts, and how many configs are unsaved (warning colour). */
  private refreshHint(): void {
    const app = this.hooks.app, el = document.getElementById("modelHint");
    if (!el) return;
    const rows = [...app.sheets.values()].flatMap((e) => e.conf.rows);
    const off = rows.filter((r) => r.off).length;
    const dirty = [...app.models.keys()].filter((n) => app.modelDirty(n)).length +
      [...app.sheets.keys()].filter((n) => app.sheetDirty(n)).length;
    el.textContent = `${rows.length} sheets${off ? `, ${off} off` : ""}${dirty ? ", unsaved" : ""}`;
    el.classList.toggle("warn", dirty > 0);
  }

  render(): void {
    const app = this.hooks.app, shown = app.modelName();
    this.refreshHint();
    app.countGames();
    const kinds = app.tree().map(({ kind, archetypes }) => {
      const models = archetypes.flatMap((a) => a.models);
      const current = !!shown && models.includes(shown);
      // Coming to another kind (arrow keys, a link) opens its folder.
      if (current && this.shownKind !== kind) {
        this.shownKind = kind;
        this.open.set(kind, true);
      }
      const details = h(
        "details",
        {
          class: `folder${current ? " is-current" : ""}`,
          dataset: { folder: kind },
        },
        h(
          "summary",
          null,
          h("span", { class: "name" }, kind),
          h("span", { class: "count" }, String(models.length)),
        ),
        h(
          "div",
          { class: "folder-items" },
          ...archetypes.flatMap((a) => [
            h("div", { class: "venv-arch" }, a.name),
            ...a.models.flatMap((m) => this.model(m, m === shown)),
          ]),
        ),
      );
      details.open = this.open.get(kind) ?? false;
      return details;
    });
    this.root.replaceChildren(...kinds, ...app.codeKinds().map((k) => this.codeFolder(k.kind, k.sheets)));
  }

  /** What Iso game 2 draws by code: a folder per kind, its sheets inside. */
  private codeFolder(kind: string, sheets: CodeSheet[]): HTMLElement {
    const sel = this.hooks.app.sel, group = sel?.kind === "code" ? sel.group : "";
    const current = sheets.some((s) => s.group === group);
    if (current && this.shownKind !== kind) this.shownKind = kind, this.open.set(kind, true);
    const details = h(
      "details",
      { class: `folder${current ? " is-current" : ""}`, dataset: { folder: kind } },
      h("summary", null, h("span", { class: "name" }, kind), h("span", { class: "count" }, String(sheets.length))),
      h("div", { class: "folder-items" }, ...sheets.map((s) => {
        const item = h("div", { class: `menu-item${s.group === group ? " is-active" : ""}`, attrs: { title: `${s.group}, drawn by ${s.source}` } }, h("span", { class: "name" }, s.label), gameBadges(["game-iso2"], true));
        item.addEventListener("click", () => this.hooks.select({ kind: "code", group: s.group }));
        if (s.group === group) this.reveal(item);
        return item;
      })),
    );
    details.open = this.open.get(kind) ?? false;
    return details;
  }

  /** A model, and its sheets when it is the one shown. */
  private model(name: string, shown: boolean): HTMLElement[] {
    const app = this.hooks.app, sel = app.sel, rows = app.rowsOf(name);
    const active = sel?.kind === "model" && sel.model === name;
    const on = rows.filter((r) => !r.row.off).length;
    const item = h(
      "div",
      {
        class: `menu-item${active ? " is-active" : shown ? " is-current" : ""}`,
        attrs: { title: app.models.get(name)?.conf.description || name },
      },
      h("span", { class: "name" }, name),
      dot(app.modelDirty(name)),
      h("span", { class: "venv-row-model" }, on === rows.length ? String(on) : `${on}/${rows.length}`),
    );
    item.addEventListener("click", () => this.hooks.select({ kind: "model", model: name }));
    if (active) this.reveal(item);
    return shown ? [item, ...app.shownRows(name).map((r) => this.sheet(r))] : [item];
  }

  private sheet({ sheet, index, row }: ReturnType<VoxelEnvApp["rowsOf"]>[number]): HTMLElement {
    const app = this.hooks.app, sel = app.sel;
    const active = sel?.kind === "row" && sel.sheet === sheet && sel.row === index;
    const box = h("input", {
      type: "checkbox",
      checked: !row.off,
      title: row.off ? "Off: not in the game" : "On in the game",
    });
    box.addEventListener("click", (e) => e.stopPropagation());
    box.addEventListener("change", () => app.setOn(sheet, index, box.checked));
    const item = h(
      "div",
      {
        class: `menu-item venv-sheet${active ? " is-active" : ""}${row.off ? " is-off" : ""}`,
        attrs: { title: `${row.label} (sheets/${sheet}), seed ${row.seed}` },
      },
      box,
      h("span", { class: "name" }, row.label.replace(/^vox_/, "")),
      gameBadges(app.games(row), true),
      ...(app.exports.exported.has(row.label) ? [exportLink(app.exports.exported.get(row.label)!)] : []),
    );
    item.addEventListener("click", () => this.hooks.select({ kind: "row", sheet, row: index }));
    if (active) this.reveal(item);
    return item;
  }

  private reveal(item: HTMLElement): void {
    queueMicrotask(() => item.scrollIntoView({ block: "nearest" }));
  }
}
