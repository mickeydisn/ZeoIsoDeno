/**
 * The pictures of the tiles' first variant in the layers panel (canvas[data-thumb=<tile index>]),
 * drawn with the shared asset stack drawing (libs/web/assetStack.ts). The asset labels
 * and sheets come from ./api/assets and ./api/image (libs/server/assetRoutes.ts).
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import { AssetImages, drawStackThumb } from "../../../../libs/web/assetStack.ts";
import { fetchJson } from "../../../../libs/web/http.ts";

const API = "./api";

export class TileThumbs {
  private readonly images = new AssetImages([], (src) => `${API}/image?path=${encodeURIComponent(src)}`, () => this.redraw());
  private root: HTMLElement | null = null;
  private cfg: BuildingConfig | null = null;
  private frame = 0;

  /** Reads the asset labels (once at start; a failure leaves placeholders). */
  async load(): Promise<void> {
    try {
      const { labels } = await fetchJson<{ labels: AssetLabelInfo[] }>(`${API}/assets`);
      this.images.setLabels(labels);
      this.redraw();
    } catch {
      // No asset index: unknown labels are drawn as placeholders.
    }
  }

  /** Draws the thumbnails of `root` (after each render of the layers panel). */
  draw(root: HTMLElement, cfg: BuildingConfig): void {
    this.root = root;
    this.cfg = cfg;
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-thumb]")) {
      const tile = cfg.listFaceKey[Number(canvas.dataset.thumb)];
      drawStackThumb(canvas, this.images, tile?.variants?.[0]?.assets ?? []);
    }
  }

  /** Images arrived: draw again on the next frame. */
  private redraw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (this.root && this.cfg) this.draw(this.root, this.cfg);
    });
  }
}
