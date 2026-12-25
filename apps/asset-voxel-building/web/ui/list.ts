/// <reference lib="dom" />
/**
 * The two kinds of building, with search. Iso game 2: those with a 3D model by age or by family, then those drawn by
 * code. Wave collapse: by where they are used.
 */
import type { Item } from "../items.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import { exportLink } from "../../../../libs/web/exportPanel.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import type { VoxelBuildingApp } from "../app.ts";

const KINDS = ["Iso game 2 buildings", "Wave collapse buildings"];

export class BuildingList {
  private search = byId<HTMLInputElement>("search");
  private groupBy = byId<HTMLSelectElement>("groupBy");

  constructor(private app: VoxelBuildingApp) {
    this.search.addEventListener("input", () => this.render());
    this.groupBy.addEventListener("change", () => this.render());
  }

  /** The kind (0, 1), the place of the sub-group in it, its name. */
  private heading(item: Item): [number, number, string] {
    if (item.kind === "wave") {
      if (item.frozen) return [1, 3, "Iso game (its frozen copy)"];
      if (item.uses[0]?.startsWith("Trade")) return [1, 0, "Trade villages of Iso game 2"];
      return item.uses.length ? [1, 1, "Creation mode"] : [1, 2, "Not in a game"];
    }
    if (item.kind === "code") return [0, 2, `No 3D, drawn by code: ${item.heading.toLowerCase()}`];
    const b = item.building;
    if (!item.games.length) return [0, 3, "3D, used by no game"];
    if (b.group !== "Buildings") return [0, 1, `3D: ${b.group.toLowerCase()}`];
    return [0, 0, `3D: ${this.groupBy.value === "family" ? b.familyLabel : `age ${String(b.age).padStart(2, "0")}`}`];
  }

  render(): void {
    const q = this.search.value.trim().toLowerCase(), groups = new Map<string, { at: [number, number, string]; list: Item[] }>();
    for (const b of this.app.shown()) {
      if (q && !`${b.id} ${b.label} ${b.words}`.toLowerCase().includes(q)) continue;
      const at = this.heading(b), key = at.join("|");
      if (!groups.has(key)) groups.set(key, { at, list: [] });
      groups.get(key)!.list.push(b);
    }
    const sorted = [...groups.values()].sort(({ at: a }, { at: b }) => a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2]));
    const items = sorted.flatMap(({ at: [kind, , name], list }, i) => [
      ...sorted[i - 1]?.at[0] === kind ? [] : [h("h3", { class: "vb-kind" }, `${KINDS[kind]} (${sorted.filter((g) => g.at[0] === kind).reduce((n, g) => n + g.list.length, 0)})`)],
      h("div", { class: "vb-head" }, `${name} (${list.length})`),
      ...list.map((b) => this.item(b)),
    ]);
    byId("list").replaceChildren(...items.length ? items : [h("p", { class: "help" }, "No building matches.")]);
    byId("list").querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  private item(b: Item): HTMLElement {
    const item = h(
      "div",
      { class: `menu-item${b.id === this.app.current ? " is-active" : ""}`, dataset: { id: b.id }, attrs: { title: b.id } },
      h("span", { class: "name" }, b.label),
      ...b.kind === "model" ? [h("span", { class: "vb-3d", title: "Has a 3D model" }, "3D")] : [],
      ...this.app.exported.has(b.id) && b.kind === "model" ? [exportLink(this.app.exported.get(b.id)!)] : [],
    );
    item.addEventListener("click", () => this.app.select(b.id));
    return item;
  }
}
