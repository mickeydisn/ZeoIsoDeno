/// <reference lib="dom" />
/** Left column: every sheet, by folder, with how the configs use it. */
import { byId, h } from "../../../lib/web/dom.ts";
import { isDirty, itemCount, itemMatches, itemStatus, outsideCount } from "../../../lib/engine/asset/manager/model.ts";
import type { SheetItem, SheetStatus } from "../types.ts";
import type { AppContext } from "./context.ts";

const STATUS_TEXT: Record<SheetStatus, string> = {
  used: "every row has an asset",
  partial: "some rows have no asset",
  empty: "config with no asset",
  unused: "no config: not loaded by the game",
  missing: "the config's PNG is not in the folder",
};

export class SheetListView {
  private readonly root = byId("sheetList");
  /** Folders the user closed (all are open by default). */
  private readonly closed = new Set<string>();

  constructor(private readonly ctx: AppContext) {
    this.root.addEventListener("click", (event) => {
      const item = (event.target as Element).closest<HTMLElement>("[data-path]");
      if (item) ctx.select(item.dataset.path!);
    });
    this.root.addEventListener("toggle", (event) => {
      const details = event.target as HTMLDetailsElement;
      const folder = details.dataset.folder;
      if (folder === undefined) return;
      if (details.open) this.closed.delete(folder);
      else this.closed.add(folder);
    }, true);
  }

  render(): void {
    const { state } = this.ctx;
    const items = this.ctx.items();
    const shown = items.filter((item) => itemMatches(item, state.filter, state.search));

    const folders = new Map<string, SheetItem[]>();
    for (const item of shown) {
      const folder = item.path.includes("/") ? item.path.slice(0, item.path.lastIndexOf("/")) : "";
      folders.set(folder, [...folders.get(folder) ?? [], item]);
    }

    const nodes = [...folders].map(([folder, list]) => {
      const details = h(
        "details",
        { class: "folder disclose", dataset: { folder } },
        h("summary", null, folder || "(root)", h("span", { class: "count" }, list.length)),
        h("div", { class: "folder-items" }, ...list.map((item) => this.itemNode(item))),
      );
      details.open = !this.closed.has(folder) || list.some((i) => i.path === state.selected);
      return details;
    });
    this.root.replaceChildren(
      ...(nodes.length ? nodes : [h("p", { class: "empty" }, "No sheet matches.")]),
    );

    const count = (s: SheetStatus) => items.filter((i) => itemStatus(i) === s).length;
    byId("totals").textContent = `${state.entries.length} configs · ${items.length} sheets · ${
      count("unused")
    } unused`;
  }

  private itemNode(item: SheetItem): HTMLButtonElement {
    const status = itemStatus(item);
    const name = item.path.split("/").pop()!;
    const group = item.entries[0]?.config.group;
    const outside = item.entries.reduce((n, e) => n + outsideCount(item.sheet, e.config), 0);
    return h(
      "button",
      {
        type: "button",
        class: "menu-item" + (item.path === this.ctx.state.selected ? " is-active" : ""),
        title: `${item.path}${group ? ` -> ${group}` : ""}\n${STATUS_TEXT[status]}${
          outside ? `\n${outside} assets below the last row of the sheet (cut empty)` : ""
        }`,
        dataset: { path: item.path },
      },
      h("span", { class: "name" }, name),
      item.entries.some(isDirty) && h("span", { class: "dirty-dot", title: "Not saved" }),
      h("span", { class: `badge ${status}${outside ? " over" : ""}` }, status === "unused" || status === "missing" ? status : itemCount(item)),
    );
  }
}
