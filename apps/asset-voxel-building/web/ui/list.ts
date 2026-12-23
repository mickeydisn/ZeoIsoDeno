/// <reference lib="dom" />
/** The buildings, by age or by family, with search. Vehicles and decor have their own groups at the end. */
import type { SingleBuilding } from "@iso-game/3d/singleBuildings.ts";
import { exportLink } from "../../../../libs/web/exportPanel.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import type { VoxelBuildingApp } from "../app.ts";

export class BuildingList {
  private search = byId<HTMLInputElement>("search");
  private groupBy = byId<HTMLSelectElement>("groupBy");

  constructor(private app: VoxelBuildingApp) {
    this.search.addEventListener("input", () => this.render());
    this.groupBy.addEventListener("change", () => this.render());
  }

  private heading(b: SingleBuilding): string {
    if (b.group !== "Buildings") return `~${b.group}`;
    return this.groupBy.value === "family" ? b.familyLabel : `Age ${String(b.age).padStart(2, "0")}`;
  }

  render(): void {
    const q = this.search.value.trim().toLowerCase(), groups = new Map<string, SingleBuilding[]>();
    for (const b of this.app.buildings) {
      if (q && !`${b.id} ${b.label} ${b.rules.map((r) => r.name).join(" ")}`.toLowerCase().includes(q)) continue;
      const key = this.heading(b);
      groups.set(key, [...groups.get(key) ?? [], b]);
    }
    const items = [...groups].sort(([a], [b]) => a.localeCompare(b)).flatMap(([key, list]) => [
      h("div", { class: "vb-head" }, `${key.replace("~", "")} (${list.length})`),
      ...list.map((b) => this.item(b)),
    ]);
    byId("list").replaceChildren(...items.length ? items : [h("p", { class: "help" }, "No building matches.")]);
    byId("list").querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  private item(b: SingleBuilding): HTMLElement {
    const item = h("div", { class: `menu-item${b.id === this.app.current ? " is-active" : ""}`, dataset: { id: b.id }, attrs: { title: b.id } }, h("span", { class: "name" }, b.label), ...(this.app.exported.has(b.id) ? [exportLink(this.app.exported.get(b.id)!)] : []));
    item.addEventListener("click", () => this.app.select(b.id));
    return item;
  }
}
