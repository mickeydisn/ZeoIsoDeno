/// <reference lib="dom" />
/** The buildings of the game chosen, by age or by family, with search and the games that use each. Vehicles, decor and what is not a voxel model have their own groups at the end. */
import type { Item } from "../items.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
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

  private heading(item: Item): string {
    if (item.kind === "layers") return "~Iso game: buildings made of layers";
    if (item.kind === "code") return `~Iso game 2: ${item.heading.toLowerCase()}`;
    const b = item.building;
    if (b.group !== "Buildings") return `~${b.group}`;
    return this.groupBy.value === "family" ? b.familyLabel : `Age ${String(b.age).padStart(2, "0")}`;
  }

  render(): void {
    const q = this.search.value.trim().toLowerCase(), groups = new Map<string, Item[]>();
    for (const b of this.app.shown()) {
      if (q && !`${b.id} ${b.label} ${b.words}`.toLowerCase().includes(q)) continue;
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

  private item(b: Item): HTMLElement {
    const item = h("div", { class: `menu-item${b.id === this.app.current ? " is-active" : ""}`, dataset: { id: b.id }, attrs: { title: b.id } }, h("span", { class: "name" }, b.label), gameBadges(b.games, true), ...(this.app.exported.has(b.id) ? [exportLink(this.app.exported.get(b.id)!)] : []));
    item.addEventListener("click", () => this.app.select(b.id));
    return item;
  }
}
