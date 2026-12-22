/// <reference lib="dom" />
/**
 * Left column: one list. The looks by layout (cottage: a, b, c); under the look
 * shown, the kits it is made of. Every kit, by archetype, is in the last folder.
 * A dirty dot marks unsaved changes. The look shown while a kit is selected stays marked.
 */
import { h, rememberFolders } from "../../../../libs/web/dom.ts";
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

/** The folder of every kit, under the buildings. */
const KITS = "All kits";

export class Sidebar {
  private open: Map<string, boolean>;
  private shownFolder: string | null = null;

  constructor(private root: HTMLElement, private hooks: SidebarHooks) {
    this.open = rememberFolders(root);
  }

  render(): void {
    const app = this.hooks.app, sel = app.sel, shown = app.lookName();
    const groups = app.lookGroups();
    // Coming to another building (arrow keys, a link) opens its folder.
    const folder = groups.find((g) => !!shown && g.looks.includes(shown))?.layout ?? null;
    if (folder && folder !== this.shownFolder) this.open.set(folder, true);
    this.shownFolder = folder;

    const items = groups.flatMap(({ layout, looks }) =>
      looks.length === 1
        ? this.look(looks[0])
        : [this.folder(layout, looks.length, layout === folder, looks.flatMap((n) => this.look(n)))]
    );
    const byArchetype = new Map<string, string[]>();
    for (const [name, e] of app.kits) {
      byArchetype.set(e.conf.archetype, [...(byArchetype.get(e.conf.archetype) ?? []), name]);
    }
    // A kit no shown look uses is only in the folder of all kits: open it then.
    const lost = sel?.kind === "kit" && !(shown && app.kitsOf(shown).includes(sel.kit));
    if (lost) this.open.set(KITS, true);
    this.root.replaceChildren(
      ...(items.length ? items : [h("p", { class: "empty" }, "No look yet: New look.")]),
      this.folder(KITS, app.kits.size, false, [...byArchetype].flatMap(([archetype, kits]) => [
        h("div", { class: "vb-arch" }, archetype),
        ...kits.map((k) => this.kit(k, false, lost)),
      ])),
    );

    const dirty = [...app.looks.keys()].filter((n) => app.lookDirty(n)).length +
      [...app.kits.keys()].filter((n) => app.kitDirty(n)).length;
    const hint = document.getElementById("lookHint");
    if (!hint) return;
    hint.textContent = `${app.looks.size} looks${dirty ? ` · ${dirty} unsaved` : ""}`;
    hint.classList.toggle("warn", dirty > 0);
  }

  private folder(name: string, count: number, current: boolean, items: HTMLElement[]): HTMLElement {
    const details = h(
      "details",
      { class: `folder${current ? " is-current" : ""}`, dataset: { folder: name } },
      h("summary", null, h("span", { class: "name" }, name), h("span", { class: "count" }, String(count))),
      h("div", { class: "folder-items" }, ...items),
    );
    details.open = this.open.get(name) ?? false;
    return details;
  }

  /** A look, and under the one shown the kits it is made of. */
  private look(name: string): HTMLElement[] {
    const app = this.hooks.app, e = app.looks.get(name)!, shown = app.lookName() === name;
    const active = app.sel?.kind === "look" && app.sel.look === name;
    const item = this.item(name, active, shown, app.lookDirty(name),
      e.conf.building === name ? "" : e.conf.building,
      e.conf.description || `${name}: ${e.conf.building}`,
      { kind: "look", look: name }, true);
    return shown ? [item, ...app.kitsOf(name).map((k) => this.kit(k, true, true))] : [item];
  }

  private kit(name: string, inLook: boolean, reveal: boolean): HTMLElement {
    const app = this.hooks.app, conf = app.kits.get(name)!.conf, users = app.kitUsers(name).length;
    const active = app.sel?.kind === "kit" && app.sel.kit === name;
    const item = this.item(name, active, false, app.kitDirty(name),
      inLook ? "kit" : `${users} look${users === 1 ? "" : "s"}`,
      `${conf.description || name}\nused by ${users} look(s): a change shows in all of them`,
      { kind: "kit", kit: name }, reveal);
    if (inLook) item.classList.add("vb-kit");
    return item;
  }

  private item(name: string, active: boolean, current: boolean, dirty: boolean, note: string, title: string, to: Selection, reveal: boolean): HTMLElement {
    const item = h(
      "div",
      { class: `menu-item${active ? " is-active" : current ? " is-current" : ""}`, attrs: { title } },
      h("span", { class: "name" }, name),
      dot(dirty),
      h("span", { class: "vb-row-note" }, note),
    );
    item.addEventListener("click", () => this.hooks.select(to));
    if (active && reveal) queueMicrotask(() => item.scrollIntoView({ block: "nearest" }));
    return item;
  }
}
