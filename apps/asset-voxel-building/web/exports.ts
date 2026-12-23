/// <reference lib="dom" />
/** The 2D export of the building shown (libs/web/exportPanel.ts), and the marks of the list. */
import { exportState, type ExportState } from "@iso-engine/asset/isoExport.ts";
import { singleGroup } from "@iso-engine/generator/voxelBuilding/singleSheet.ts";
import { isoSheet } from "@iso-engine/generator/voxelBuilding/placeable/isoSheet.ts";
import { encodePalettePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { renderExportPanel } from "../../../libs/web/exportPanel.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import type { VoxelBuildingApp } from "./app.ts";

const API = "./api";

type Sheet = ReturnType<typeof isoSheet>;

/** Where the export of model `id` stands, compared with the files the server has. */
async function stateOf(id: string, { image, config }: Sheet): Promise<ExportState> {
  const get = (url: string) => fetch(url, { cache: "no-store" });
  const c = await get(`${API}/export-config/${singleGroup(id)}`);
  const p = c.ok ? await get(`${API}/image?path=${encodeURIComponent(config.src)}`) : null;
  if (!c.ok && c.status !== 404) throw new Error(`cannot read the Asset Manager config (${c.status})`);
  return await exportState({ config, label: config.images[0].label, row: 0, picture: image }, c.ok ? await c.text() : null, p?.ok ? new Uint8Array(await p.arrayBuffer()) : null);
}

async function write(id: string, { image, config }: Sheet): Promise<void> {
  let text = "";
  for (const byte of await encodePalettePng(image)) text += String.fromCharCode(byte);
  await fetchJson(`${API}/export/${id}`, jsonBody("POST", { png: btoa(text), config }));
}

export class SingleExports {
  private sheet(id: string): Sheet {
    const wish = this.app.sheets.get(id);
    return isoSheet(id, wish && `4xBldAge${wish.age}`, wish?.dress);
  }

  private seq = 0;
  private busy = false;
  private error = "";
  private progress = "";

  constructor(private app: VoxelBuildingApp) {}

  async show(): Promise<void> {
    const root = byId("exportPanel"), seq = ++this.seq, id = this.app.current;
    const { image, config } = this.sheet(id);
    const view = {
      name: config.images[0].label,
      state: null as ExportState | null,
      // the panel shows the first row: the building at rest
      picture: new Raster(image.width, config.imgHeight, image.data.slice(0, image.width * config.imgHeight * 4)),
      src: config.src,
      note: `Cell ${config.imgWidth} × ${config.imgHeight} px. The 2D game shows it only if you take it from the Asset Manager.`,
      busy: this.busy,
      error: this.error,
      onExport: () => void this.run(id),
    };
    const render = (v: typeof view) => (renderExportPanel(root, v), root.append(this.allButton()));
    render(view);
    try {
      let state = await stateOf(id, { image, config });
      if (state === "exported" && this.app.dirty(id)) state = "changed";
      if (seq === this.seq) render({ ...view, state });
    } catch (e) {
      if (seq === this.seq) render({ ...view, error: (e as Error).message });
    }
  }

  /** What is shown is not a voxel model: nothing to export. */
  clear(): void {
    this.seq++;
    byId("exportPanel").replaceChildren();
  }

  private allButton(): HTMLElement {
    const button = h("button", { type: "button", disabled: this.busy }, "Export all missing or stale");
    button.addEventListener("click", () => void this.runAll());
    return h("div", { class: "btn-row" }, button, h("span", { class: "help" }, this.progress));
  }

  /** Every building of the list, one after the other; only what is not up to date is written. */
  private async runAll(): Promise<void> {
    this.busy = true, this.error = "";
    let written = 0;
    const all = this.app.buildings;
    try {
      for (const [n, { id }] of all.entries()) {
        this.progress = `${n + 1} / ${all.length}: ${id} (${written} written)`;
        void this.show();
        const sheet = this.sheet(id);
        if (await stateOf(id, sheet) !== "exported") {
          await write(id, sheet), written++;
          this.app.exported.set(id, sheet.config.src);
        }
      }
      this.progress = `${all.length} checked, ${written} written`;
    } catch (e) {
      this.error = `Export failed: ${(e as Error).message}`;
    }
    this.busy = false;
    this.app.redraw();
  }

  private async run(id: string): Promise<void> {
    this.busy = true, this.error = "";
    void this.show();
    try {
      // the 3D game reads the saved edit: the sheet must show the same
      if (this.app.dirty(id)) await this.app.save();
      if (this.app.dirty(id)) throw new Error("the edit could not be saved (see the status line)");
      const sheet = this.sheet(id);
      await write(id, sheet);
      this.app.exported.set(id, sheet.config.src);
    } catch (e) {
      this.error = `Export failed: ${(e as Error).message}`;
    }
    this.busy = false;
    this.app.redraw();
  }
}
