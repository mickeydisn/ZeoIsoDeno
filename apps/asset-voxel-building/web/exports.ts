/// <reference lib="dom" />
/** The 2D export of the building shown (libs/web/exportPanel.ts), and the marks of the list. */
import { exportState, type ExportState } from "@iso-engine/asset/isoExport.ts";
import { singleGroup, singleSheet } from "@iso-engine/generator/voxelBuilding/singleSheet.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { placeableFaces } from "@iso-game/3d/placeable.ts";
import { byId } from "../../../libs/web/dom.ts";
import { renderExportPanel } from "../../../libs/web/exportPanel.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import type { VoxelBuildingApp } from "./app.ts";

const API = "./api";

function draw(app: VoxelBuildingApp, id: string) {
  const b = app.buildings.find((x) => x.id === id)!;
  return singleSheet(id, placeableFaces(id, { x: 0, y: 0, r: 0, seed: 1 }), b.w, b.h);
}

export class SingleExports {
  private seq = 0;
  private busy = false;
  private error = "";

  constructor(private app: VoxelBuildingApp) {}

  async show(): Promise<void> {
    const root = byId("exportPanel"), seq = ++this.seq, id = this.app.current;
    const { image, config } = draw(this.app, id);
    const view = {
      name: config.images[0].label,
      state: null as ExportState | null,
      picture: image,
      src: config.src,
      note: `Cell ${config.imgWidth} × ${config.imgHeight} px. The 2D game shows it only if you take it from the Asset Manager.`,
      busy: this.busy,
      error: this.error,
      onExport: () => void this.run(id),
    };
    renderExportPanel(root, view);
    try {
      const group = singleGroup(id);
      const get = (url: string) => fetch(url, { cache: "no-store" });
      const c = await get(`${API}/export-config/${group}`);
      const p = c.ok ? await get(`${API}/image?path=${encodeURIComponent(config.src)}`) : null;
      if (!c.ok && c.status !== 404) throw new Error(`cannot read the Asset Manager config (${c.status})`);
      let state = await exportState({ config, label: view.name, row: 0, picture: image }, c.ok ? await c.text() : null, p?.ok ? new Uint8Array(await p.arrayBuffer()) : null);
      if (state === "exported" && this.app.dirty(id)) state = "changed";
      if (seq === this.seq) renderExportPanel(root, { ...view, state });
    } catch (e) {
      if (seq === this.seq) renderExportPanel(root, { ...view, error: (e as Error).message });
    }
  }

  private async run(id: string): Promise<void> {
    this.busy = true, this.error = "";
    void this.show();
    try {
      // the 3D game reads the saved edit: the sheet must show the same
      if (this.app.dirty(id)) await this.app.save();
      if (this.app.dirty(id)) throw new Error("the edit could not be saved (see the status line)");
      const { image, config } = draw(this.app, id);
      let text = "";
      for (const byte of await encodePng(image)) text += String.fromCharCode(byte);
      await fetchJson(`${API}/export/${id}`, jsonBody("POST", { png: btoa(text), config }));
      this.app.exported.set(id, config.src);
    } catch (e) {
      this.error = `Export failed: ${(e as Error).message}`;
    }
    this.busy = false;
    this.app.redraw();
  }
}
