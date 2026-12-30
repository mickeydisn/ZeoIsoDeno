/// <reference lib="dom" />
/**
 * Pictures of the items: the NE cell of an asset, its colour filter applied
 * the way the game does it (assetLoaderOpti.getAsset: colorVariation of
 * canvasFilterStrToValue; no filter = the raw cell).
 *
 * The Items tab writes <canvas data-asset="label" data-filter="..."> and calls
 * paint(root): each canvas is drawn once it scrolls into view.
 */
import { BitmapCache } from "../../../../libs/web/http.ts";
import type { AssetCell } from "@iso-engine/generator/map/plants/items.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import { colorVariation } from "../../../../libs/web/asset/colorVariation.ts";
import { imageUrl } from "../api.ts";

type Picture = OffscreenCanvas | null;

export class AssetThumbs {
  private readonly bitmaps = new BitmapCache();
  private readonly pictures = new Map<string, Promise<Picture>>();
  private observer: IntersectionObserver | null = null;

  constructor(public index: Map<string, AssetCell>) {}

  /** New asset configs: every picture is made again. */
  reset(index: Map<string, AssetCell>): void {
    this.index = index;
    this.pictures.clear();
    this.bitmaps.clear();
  }

  /** The filtered NE cell of an asset (null: no such asset or no sheet). */
  picture(label: string, filter: string): Promise<Picture> {
    const key = `${label}#${filter}`;
    let p = this.pictures.get(key);
    if (!p) {
      p = this.make(label, filter);
      this.pictures.set(key, p);
    }
    return p;
  }

  private async make(label: string, filter: string): Promise<Picture> {
    const cell = this.index.get(label);
    if (!cell) return null;
    try {
      const bmp = await this.bitmaps.get(imageUrl(cell.src));
      const c = new OffscreenCanvas(cell.w, cell.h);
      c.getContext("2d")!.drawImage(
        bmp,
        cell.x,
        cell.y,
        cell.w,
        cell.h,
        0,
        0,
        cell.w,
        cell.h,
      );
      return filter
        ? colorVariation(c, canvasFilterStrToValue(filter)) ?? c
        : c;
    } catch {
      return null;
    }
  }

  /** Draws every canvas[data-asset] of root when it comes into view. */
  paint(root: HTMLElement): void {
    this.observer?.disconnect();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        void this.draw(e.target as HTMLCanvasElement);
      }
    }, { rootMargin: "200px" });
    this.observer = io;
    root.querySelectorAll<HTMLCanvasElement>("canvas[data-asset]").forEach((
      c,
    ) => io.observe(c));
  }

  private async draw(canvas: HTMLCanvasElement): Promise<void> {
    const pic = await this.picture(
      canvas.dataset.asset!,
      canvas.dataset.filter ?? "",
    );
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.classList.toggle("is-missing", !pic);
    if (!pic) return;
    // Fit the cell, bottom-centred (the sprite stands on its tile).
    const s = Math.min(canvas.width / pic.width, canvas.height / pic.height);
    const w = pic.width * s, h = pic.height * s;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(pic, (canvas.width - w) / 2, canvas.height - h, w, h);
  }
}
