/// <reference lib="dom" />
/**
 * Centre: the 3D view (three.js, libs/3d/voxelEnvThree.ts), the 4 directions
 * drawn by the engine's rasteriser (the same function as the server's sheet
 * render: same picture), the old asset of the same label, and 16 variants
 * (seeds). Drawn a short while after the last edit; the variants one by one,
 * so the page stays responsive.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import { BitmapCache } from "../../../../libs/web/http.ts";
import type { EnvOrbitView } from "../../../../libs/3d/voxelEnvThree.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import { renderMesh } from "@iso-engine/asset/voxelEnv/render.ts";
import { renderDirections } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { tileDiamond } from "@iso-engine/iso/tileOutline.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "@iso-engine/config/paths.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { imageUrl } from "../api.ts";
import type { VoxelEnvApp } from "../app.ts";

const W = ASSET_CELL_W, H = ASSET_CELL_H;
const VARIANTS = 16;

/** First seed of the page of 16 that holds `seed`. */
export const pageOf = (seed: number): number => Math.floor(seed / VARIANTS) * VARIANTS;

export class Stage {
  private view3d: EnvOrbitView | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Bumped by each new draw: older variant loops stop. */
  private generation = 0;
  private bitmaps = new BitmapCache();

  private loading = false;

  constructor(private app: VoxelEnvApp, private pickSeed: (seed: number) => void) {}

  /** The 3D preview is optional: loaded when first shown; without libs/3d the editor works without it. */
  private async loadView3d(): Promise<void> {
    try {
      const { EnvOrbitView } = await import("../../../../libs/3d/voxelEnvThree.ts");
      this.view3d = new EnvOrbitView(byId<HTMLCanvasElement>("view3d"));
      this.show();
    } catch (e) {
      console.warn("3D view off:", e);
    }
  }

  /** Draws the selection again, soon (edits come in bursts). */
  show(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.draw(), 80);
  }

  private cell(img: Raster | null, caption: string, cls = ""): HTMLElement {
    const zoom = this.app.prefs.zoom;
    const canvas = h("canvas", { width: W, height: H, style: { width: `${W * zoom}px`, height: `${H * zoom}px` } });
    const ctx = canvas.getContext("2d")!;
    if (img) {
      const out = new ImageData(img.width, img.height);
      out.data.set(img.data);
      ctx.putImageData(out, 0, 0);
    }
    if (this.app.prefs.grid) this.tile(ctx);
    return h("div", { class: `venv-cell ${cls}` }, canvas, h("span", { class: "cap" }, caption));
  }

  /** The game's tile, under the sprite (drawn over it, thin). */
  private tile(ctx: CanvasRenderingContext2D) {
    const d = tileDiamond();
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.strokeStyle = "rgba(90, 127, 208, 0.9)";
    ctx.beginPath();
    d.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  private draw(): void {
    const gen = ++this.generation;
    const app = this.app, model = app.model(), row = app.row(), seed = app.seed();
    const title = byId("stageTitle"), hint = byId("stageHint"), dirs = byId("dirs"), variants = byId("variants");
    byId("seedRange").textContent = `${pageOf(seed)} – ${pageOf(seed) + VARIANTS - 1}`;
    if (!model) {
      title.textContent = "—", hint.textContent = "", dirs.replaceChildren(), variants.replaceChildren();
      return;
    }
    title.textContent = row ? row.label : app.modelName()!;
    hint.textContent = `model ${app.modelName()} (${model.archetype}), seed ${seed}${row?.overrides ? ", own changes" : ""}${row?.off ? ", off in the game" : ""}`;

    let mesh;
    try {
      mesh = generateModel(model, seed, row?.overrides);
    } catch (e) {
      dirs.replaceChildren(h("p", { class: "empty" }, `Cannot generate: ${(e as Error).message}`));
      variants.replaceChildren();
      return;
    }
    const solid = this.app.prefs.view3d !== false;
    byId("view3d").parentElement!.hidden = !solid;
    if (solid && !this.loading) this.loading = true, void this.loadView3d();
    this.view3d?.setMesh(mesh);
    const cells = renderDirections(mesh).map((img, i) => this.cell(img, ASSET_DIRS_4[i]));
    dirs.replaceChildren(...cells);

    // The old asset of the same label (without vox_), NE.
    const old = row && app.prefs.old ? app.old[row.label.replace(/^vox_/, "")] : null;
    if (old) {
      const box = this.cell(null, "old NE", "old");
      dirs.append(box);
      this.bitmaps.get(imageUrl(old.src)).then((bmp) => {
        if (gen !== this.generation) return;
        const ctx = box.querySelector("canvas")!.getContext("2d")!;
        ctx.drawImage(bmp, 0, old.row * H, W, H, 0, 0, W, H);
      }).catch(() => {});
    }

    // 16 variants of the page, one per tick.
    const first = pageOf(seed);
    variants.replaceChildren();
    let i = 0;
    const next = () => {
      if (gen !== this.generation || i >= VARIANTS) return;
      const s = first + i++;
      const img = renderMesh(generateModel(model, s, row?.overrides));
      const c = this.cell(img, `seed ${s}`, s === seed ? "is-active" : "");
      c.title = "Take this seed";
      c.addEventListener("click", () => this.pickSeed(s));
      variants.append(c);
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }
}
