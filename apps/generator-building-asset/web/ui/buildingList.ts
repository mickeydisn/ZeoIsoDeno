/// <reference lib="dom" />
/**
 * Left column, top: the building configs, each with its coverage mark (every
 * tile type drawn / some / none) and its issue counts. Click: opens it.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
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
    this.root.replaceChildren(
      ...list.map((b) => {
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
          h("span", { class: `badge ${cls}` }, `${b.coverage.drawn}/${b.coverage.total}`),
        );
      }),
      ...(list.length ? [] : [h("p", { class: "hint" }, "No building.")]),
    );
  }
}
