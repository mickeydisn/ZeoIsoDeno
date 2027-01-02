/// <reference lib="dom" />
/**
 * The 2D export of the sheet shown (libs/web/exportPanel.ts) and the marks of the list. A sheet file is one iso
 * sheet, one row per asset; the export is what saving it already writes (exportConfigs.ts).
 */
import { exportState, type ExportState } from "@iso-engine/asset/isoExport.ts";
import { assetConfigFor, sheetGroup } from "@iso-engine/asset/voxelEnv/exports.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import { renderDirections } from "@iso-engine/asset/voxelEnv/sheet.ts";
import type { SheetConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { ASSET_CELL_H, ASSET_CELL_W } from "@iso-engine/config/paths.ts";
import { byId } from "../../../libs/web/dom.ts";
import { renderExportPanel } from "../../../libs/web/exportPanel.ts";
import type { VoxelEnvApp } from "./app.ts";
import { exportSheets, readExport } from "./api.ts";

export class SheetExports {
  /** Asset labels already in the Asset Manager, with their sheet's path there. */
  readonly exported = new Map<string, string>();
  private seq = 0;
  private busy = false;
  private error = "";

  constructor(private app: VoxelEnvApp) {}

  /** Reads which labels are exported (for the list marks), from the saved sheets. */
  async refreshMarks(): Promise<void> {
    this.exported.clear();
    for (const e of this.app.sheets.values()) {
      const conf = assetConfigFor(e.conf);
      const found = (await readExport(sheetGroup(e.conf), conf.src)).config;
      if (!found) continue;
      for (const i of JSON.parse(found).images as { label: string }[]) this.exported.set(i.label, conf.src);
    }
  }

  private picture(sheet: SheetConf, index: number): Raster | null {
    const row = sheet.rows[index], model = this.app.models.get(row.model)?.conf;
    if (!model) return null;
    const image = new Raster(4 * ASSET_CELL_W, ASSET_CELL_H);
    renderDirections(generateModel(model, row.seed, row.overrides)).forEach((cell, c) => image.put(cell, c * ASSET_CELL_W, 0));
    return image;
  }

  /** The item shown: the selected row, or the first row of the selected model. */
  private item(): { name: string; index: number } | null {
    const sel = this.app.sel;
    if (sel?.kind === "row") return { name: sel.sheet, index: sel.row };
    const first = this.app.rowsOf(this.app.modelName() ?? "")[0];
    return first ? { name: first.sheet, index: first.index } : null;
  }

  async show(): Promise<void> {
    const root = byId("exportPanel"), seq = ++this.seq, item = this.item();
    const sheet = item && this.app.sheets.get(item.name)?.conf;
    const row = sheet && sheet.rows[item!.index];
    const view = {
      name: row?.label ?? "",
      state: null as ExportState | null,
      picture: sheet && row ? this.picture(sheet, item!.index) : null,
      src: sheet ? assetConfigFor(sheet).src : "",
      note: !row ? "This model has no sheet: add one (+ Sheet)." : row.off ? "Switched off: tick its box in the list to export it." : `Row ${item!.index + 1} of the sheet ${sheetGroup(sheet!)}.`,
      busy: this.busy,
      error: this.error,
      onExport: () => void this.run(item!.name),
    };
    renderExportPanel(root, view);
    if (!sheet || !row || !view.picture) return;
    try {
      const found = await readExport(sheetGroup(sheet), view.src);
      let state = await exportState({ config: assetConfigFor(sheet), label: row.label, row: item!.index, picture: view.picture }, found.config, found.png);
      if (state === "exported" && this.app.sheetDirty(item!.name)) state = "changed";
      if (seq === this.seq) renderExportPanel(root, { ...view, state });
    } catch (e) {
      if (seq === this.seq) renderExportPanel(root, { ...view, error: (e as Error).message });
    }
  }

  /** Saves what is unsaved, writes the configs, then waits for the server to draw the sheet. */
  private async run(sheetName: string): Promise<void> {
    this.busy = true, this.error = "";
    void this.show();
    try {
      await this.app.save();
      if (this.app.sheetDirty(sheetName)) throw new Error("the sheet could not be saved (see the status line)");
      await exportSheets();
      const sheet = this.app.sheets.get(sheetName)!.conf, conf = assetConfigFor(sheet);
      const index = sheet.rows.findIndex((r) => !r.off);
      for (let tries = 0; index >= 0; tries++) {
        const found = await readExport(sheetGroup(sheet), conf.src), picture = this.picture(sheet, index)!;
        if (await exportState({ config: conf, label: sheet.rows[index].label, row: index, picture }, found.config, found.png) === "exported") break;
        if (tries >= 40) throw new Error("the configs are written but the server has not drawn the picture: is the main server running (deno task start)?");
        await new Promise((done) => setTimeout(done, 500));
      }
    } catch (e) {
      this.error = `Export failed: ${(e as Error).message}`;
    }
    this.busy = false;
    await this.refreshMarks();
    this.app.redraw();
  }
}
