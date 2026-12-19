/// <reference lib="dom" />
/**
 * Left column, top: the building configs, grouped by layout (townhouse_a,
 * townhouse_b: one folder "townhouse", its looks; the presets together), each
 * with its coverage mark (every tile type drawn / some / none) and its issue
 * counts. A layout with one look is a plain line. The open building's folder is
 * open; a search opens every folder. Click: opens it.
 */
import { byId, h, rememberFolders } from "../../../../libs/web/dom.ts";
import { layoutOf } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingSummary } from "../types.ts";

export interface BuildingListHost {
  readonly buildings: readonly BuildingSummary[];
  readonly current: string | null;
  readonly dirty: boolean;
  open(name: string): void;
}

const MARK: Record<BuildingSummary["coverage"]["mark"], [string, string]> = {
  all: ["used", "every tile type is drawn"],
  some: ["partial", "some tile types are drawn"],
  none: ["empty", "nothing drawn"],
};

export class BuildingListView {
  private readonly root = byId("buildingList");
  private readonly search = byId<HTMLInputElement>("buildingSearch");
  private readonly folders = rememberFolders(this.root);
  private shown: string | null = null;

  constructor(private readonly host: BuildingListHost) {
    this.root.addEventListener("click", (event) => {
      const name = (event.target as Element).closest<HTMLElement>("[data-building]")?.dataset.building;
      if (name) host.open(name);
    });
    this.search.addEventListener("input", () => this.render());
  }

  render(): void {
    const q = this.search.value.trim().toLowerCase();
    const list = this.host.buildings.filter((b) => !q || `${b.name} ${b.title}`.toLowerCase().includes(q));
    byId("buildingTotals").textContent = `${this.host.buildings.length}`;
    const groups = new Map<string, BuildingSummary[]>();
    for (const b of list) {
      const key = b.name.startsWith("_preset") ? "Presets" : layoutOf(b.name);
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(b);
    }
    const item = (b: BuildingSummary) => {
        const [cls, what] = MARK[b.coverage.mark];
        const active = b.name === this.host.current;
        return h(
          "button",
          {
            type: "button",
            class: `menu-item${active ? " is-active" : ""}`,
            dataset: { building: b.name },
            title: `${b.title}${b.game ? " (placed by the game)" : ""}: ${what} (${b.coverage.drawn} drawn, ${b.coverage.empty} empty, ${b.coverage.total} tile types)`,
          },
          h("span", { class: "name" }, b.name),
          active && this.host.dirty ? h("span", { class: "dirty-dot", title: "unsaved changes" }) : null,
          b.errors ? h("span", { class: "badge err", title: `${b.errors} error(s)` }, `${b.errors}`) : null,
          b.warnings ? h("span", { class: "badge warn", title: `${b.warnings} warning(s)` }, `${b.warnings}`) : null,
          h("span", { class: `badge ${cls}`, title: `${b.coverage.drawn} of ${b.coverage.total} tile types drawn` }, `${b.coverage.drawn}/${b.coverage.total}`),
        );
    };
    this.root.replaceChildren(
      ...[...groups].map(([key, items]) => {
        if (items.length === 1 && key !== "Presets") return item(items[0]);
        const current = items.some((b) => b.name === this.host.current);
        return h(
          "details",
          { class: `folder disclose${current ? " is-current" : ""}`, open: !!q || current || (this.folders.get(key) ?? false), dataset: { folder: key } },
          h("summary", { title: key === "Presets" ? "Starting points" : `Layout ${key}: ${items.length} looks` }, key, h("span", { class: "count" }, String(items.length))),
          h("div", { class: "folder-items" }, ...items.map(item)),
        );
      }),
      ...(list.length ? [] : [h("p", { class: "hint" }, "No building.")]),
    );
    // Another building opened: bring its line into view.
    if (this.host.current !== this.shown) {
      this.shown = this.host.current;
      requestAnimationFrame(() => this.root.querySelector(".menu-item.is-active")?.scrollIntoView({ block: "nearest" }));
    }
  }
}
