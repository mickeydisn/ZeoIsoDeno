/// <reference lib="dom" />
/**
 * The middle: a voxel model in 3D (with the look of Iso game 2 and its real sheet when that game is chosen), a building
 * of Iso game grown as the game grows it, or the real sheet of what is code.
 */
import { assetLabelIndex } from "@iso-engine/asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { singleGroup } from "@iso-engine/generator/voxelBuilding/singleSheet.ts";
import { AssetImages } from "../../../../libs/web/asset/assetStack.ts";
import { GroupView } from "../../../../libs/web/asset/groupView.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";
import type { VoxelBuildingApp } from "../app.ts";
import type { Item } from "../items.ts";
import { BuildingView } from "./view.ts";

const imageUrl = (src: string) => `./api/image?path=${encodeURIComponent(src)}`;

export class Stage {
  private view = new BuildingView(byId<HTMLCanvasElement>("view3d"));
  private group = new GroupView(imageUrl);
  private images = new AssetImages([], imageUrl, () => this.flat.redraw());
  private flat = new BuildingView2d(() => this.images);
  private grown = h("div", { class: "btn-row" });
  private seq = 0;

  constructor(private app: VoxelBuildingApp) {
    byId("sheet").append(this.grown, this.group.el);
    byId("layers").append(this.flat.el);
  }

  /** The model again, after an edit. */
  edited(): void {
    this.view.build();
  }

  show(item: Item): void {
    const seq = ++this.seq;
    const iso2 = item.kind === "model" && this.app.filter.choice === "game-iso2" && item.games.includes("game-iso2");
    const baked = item.kind === "model" && this.app.sheets.has(item.id);
    // Iso game 2 draws its vehicles bigger, by code: the model is not what one sees there
    const solid = item.kind === "model" && (!iso2 || baked);
    this.grown.replaceChildren();
    byId("viewBar").hidden = byId("solid").hidden = byId("turnHint").hidden = !solid;
    byId("layers").hidden = item.kind !== "layers";
    byId("sheet").hidden = item.kind === "model" && !iso2;
    for (const id of ["fill", "working"]) (byId(id).parentElement as HTMLElement).hidden = iso2;
    byId("stageNote").hidden = !iso2 && item.kind === "model";
    byId("stageNote").textContent = item.kind === "layers"
      ? "As Iso game grows it on its map; below, the pictures it is made of, in the 4 directions."
      : item.kind === "code"
      ? "The real sheet Iso game 2 draws from."
      : baked
      ? "Above: the model with the look of Iso game 2 (you can turn it). Below: the real sheet the game draws from, in the 4 directions."
      : "The real sheet Iso game 2 draws from: it has its own bigger drawing of this one, not the voxel model.";
    if (solid) this.view.show(item.id, iso2);
    if (item.kind === "layers") return void this.layers(item.config, seq);
    if (item.kind === "code") return void this.sheet(item.group, seq);
    if (iso2) void this.sheet(baked ? singleGroup(item.id) : `life_veh_${item.id}`, seq);
    else void this.group.show(null);
  }

  private async sheet(name: string, seq: number): Promise<void> {
    try {
      const group = await fetchJson<TypeAssetGroupConfig>(`./api/export-config/${name}`, { cache: "no-store" });
      if (seq === this.seq) await this.group.show(group);
    } catch {
      if (seq === this.seq) this.group.el.replaceChildren(h("p", { class: "empty" }, `No sheet ${name}: Iso game 2 has no picture of it yet (tools/bakeSheets.ts makes it).`));
    }
  }

  private async layers(id: string, seq: number): Promise<void> {
    void this.group.show(null);
    const { config, sheets } = await fetchJson<{ config: BuildingConfig; sheets: TypeAssetGroupConfig[] }>(`./api/iso-building/${id}`);
    if (seq !== this.seq) return;
    this.images.setLabels(assetLabelIndex(sheets));
    let seed = 1, size = 0;
    const sizes = config.sizes?.length ? config.sizes : [{ name: "one size", grow: undefined }];
    const draw = () => {
      const problem = this.flat.show(config, { seed, grow: sizes[size].grow, key: `${id} ${size} ${seed}` });
      if (problem) byId("stageNote").textContent = `Cannot be grown: ${problem}`;
    };
    const button = (text: string, run: () => void) => {
      const b = h("button", { type: "button" }, text);
      b.addEventListener("click", () => (run(), draw()));
      return b;
    };
    this.grown.replaceChildren(...sizes.map((s, i) => button(s.name, () => size = i)), button("Another one", () => seed++));
    draw();
    await this.group.show(sheets);
  }
}
