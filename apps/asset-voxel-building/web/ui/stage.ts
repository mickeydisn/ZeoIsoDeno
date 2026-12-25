/// <reference lib="dom" />
/**
 * The middle: a voxel model in 3D (by default with the look of Iso game 2) and the rows of its sheets below; only the
 * rows for what has no 3D model; a wave collapse building grown as the game grows it, the rows it draws with below.
 */
import { assetLabelIndex } from "@iso-engine/asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { AssetImages } from "../../../../libs/web/asset/assetStack.ts";
import { SheetRows } from "../../../../libs/web/asset/sheetRows.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";
import type { VoxelBuildingApp } from "../app.ts";
import type { Item } from "../items.ts";
import { BuildingView } from "./view.ts";

const imageUrl = (src: string) => `./api/image?path=${encodeURIComponent(src)}`;

export class Stage {
  private view = new BuildingView(byId<HTMLCanvasElement>("view3d"));
  private rows = new SheetRows(imageUrl);
  private images = new AssetImages([], imageUrl, () => this.flat.redraw());
  private flat = new BuildingView2d(() => this.images);
  private grown = h("div", { class: "btn-row" });
  private look = byId<HTMLInputElement>("isoLook");
  private seq = 0;

  constructor(private app: VoxelBuildingApp) {
    byId("sheet").append(this.grown, this.rows.el);
    byId("layers").append(this.flat.el);
    this.look.addEventListener("change", () => this.show(app.item()));
  }

  /** The model again, after an edit. */
  edited(): void {
    this.view.build();
  }

  scale(scale: number): void {
    this.rows.setScale(scale);
  }

  show(item: Item): void {
    const seq = ++this.seq;
    const solid = item.kind === "model", iso2 = solid && item.games.includes("game-iso2"), cartoon = iso2 && this.look.checked;
    this.grown.replaceChildren();
    byId("viewBar").hidden = byId("solid").hidden = byId("turnHint").hidden = !solid;
    byId("layers").hidden = item.kind !== "wave";
    (this.look.parentElement as HTMLElement).hidden = !iso2;
    // what the lit model has and the cartoon one has not
    for (const id of ["fill", "working", "night"]) (byId(id).parentElement as HTMLElement).hidden = cartoon;
    if (cartoon) this.view.day();
    byId("stageNote").textContent = item.kind === "wave"
      ? "As the game grows it on its map; below, the pictures it is made of."
      : item.kind === "code"
      ? "No 3D model: the sheet Iso game 2 draws from."
      : item.sheets.length
      ? "The model (drag to turn), and below the sheet the game draws from."
      : "No sheet: not exported to 2D.";
    if (solid) this.view.show(item.id, cartoon);
    if (item.kind === "wave") return void this.wave(item, seq);
    void this.rows.show(item.sheets.map((s) => ({ config: s.config, labels: s.labels ?? undefined })));
  }

  private async wave(item: Extract<Item, { kind: "wave" }>, seq: number): Promise<void> {
    void this.rows.show([]);
    const url = `./api/${item.frozen ? "iso-building" : "wave"}/${item.config}`;
    const { config, sheets } = await fetchJson<{ config: BuildingConfig; sheets: TypeAssetGroupConfig[] }>(url, { cache: "no-store" });
    if (seq !== this.seq) return;
    this.images.setLabels(assetLabelIndex(sheets));
    let seed = 1, size = 0;
    const sizes = config.sizes?.length ? config.sizes : [{ name: "one size", grow: undefined }];
    const draw = () => {
      const problem = this.flat.show(config, { seed, grow: sizes[size].grow, key: `${item.id} ${size} ${seed}` });
      if (problem) byId("stageNote").textContent = `Cannot be grown: ${problem}`;
    };
    const button = (text: string, run: () => void) => {
      const b = h("button", { type: "button" }, text);
      b.addEventListener("click", () => (run(), draw()));
      return b;
    };
    this.grown.replaceChildren(...sizes.map((s, i) => button(s.name, () => size = i)), button("Another one", () => seed++));
    draw();
    await this.rows.show(sheets.map((config) => ({ config })));
  }
}
