/**
 * Where a picture is made and how it reaches the page's canvas: the size of that canvas, in pixel art or a finer view a
 * buffer apart, enlarged over it at the end, and where the land then lies on the page.
 */
import { SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import type { IsoView } from "@iso-engine/iso/view.ts";
import type { PictureAt } from "@iso-game/protocol/sceneMessages.ts";
import type { ArtZoom } from "../camera/artZoom.ts";
import type { PalettePass } from "../effects/palette.ts";
import { type ArtWindow, fineWindow, SceneScreen } from "../camera/screen.ts";
import type { SceneSheets } from "./sheets.ts";
import type { Slip } from "../camera/slip.ts";

/**
 * Px of the canvas at most when the view is far, with the effects: more keeps the card full, and one picture in ten comes
 * late. The zoom it starts under, and the one it ends at.
 */
const FAR_PIXELS = 5_000_000, FAR_ZOOM = [0.7, 0.8] as const;

export class PictureCanvas {
  /** Where the picture is made: the page's canvas, in pixel art a small buffer enlarged over it at the end. */
  ctx: OffscreenCanvasRenderingContext2D;
  private page: OffscreenCanvasRenderingContext2D;
  /** Size of the window, css px. */
  private css = { w: 1, h: 1 };
  /** The window wanted; in pixel art it is set at the start of the next picture, so the canvas is never shown empty. */
  private wanted: [number, number, number] | null = null;
  /** The last window asked for, and whether its canvas is kept to FAR_PIXELS. */
  private asked: [number, number, number] | null = null;
  private lean = false;
  private finer = 1;
  /** Where the window lies in the buffer of the last picture; null: it is drawn on the canvas itself. */
  window: ArtWindow | null = null;
  /** Px of the buffer or canvas for one of the page. */
  ratio = 1;
  private told = "";
  /** The pictures are drawn pixel by pixel (cells kept smaller). */
  private pixel: boolean;

  constructor(private canvas: OffscreenCanvas, private sheets: SceneSheets) {
    this.pixel = sheets.scale < 1;
    this.page = canvas.getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D;
    this.ctx = sheets.art ? new OffscreenCanvas(1, 1).getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D : this.page;
  }

  /** A window of another size; set by `resize`. */
  want(w: number, h: number, ratio: number, finer: number): void {
    this.wanted = this.asked = [w, h, ratio];
    this.finer = finer;
    // the picture is made apart, then enlarged
    if (finer > 1 && this.ctx === this.page) this.ctx = new OffscreenCanvas(1, 1).getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D;
  }
  /** The canvas is made smaller, or whole again, as the view goes far or near. */
  fit(effects: boolean, zoom: number): void {
    const lean = !this.sheets.art && this.finer === 1 && effects && zoom < (this.lean ? FAR_ZOOM[1] : FAR_ZOOM[0]);
    if (lean !== this.lean) this.lean = lean, this.wanted = this.asked;
  }
  resize(): void {
    if (!this.wanted) return;
    const [w, h, full] = this.wanted, ratio = this.lean ? Math.min(full, Math.max(1, Math.sqrt(FAR_PIXELS / (w * h)))) : full;
    this.wanted = null;
    this.canvas.width = Math.max(1, Math.round(w * ratio));
    this.canvas.height = Math.max(1, Math.round(h * ratio));
    this.ratio = ratio / this.finer;
    this.css = { w, h };
  }

  /** The screen of a picture; made in a buffer, that one takes its size. */
  screenAt(now: number, view: IsoView, art: ArtZoom): SceneScreen {
    const { css, ratio, finer, canvas: page } = this, { canvas } = this.ctx;
    this.window = this.sheets.art ? art.screen(now, view, css, ratio, this.sheets.scale * SHEET_SCALE, page.width) : finer > 1 ? fineWindow(view, css.w, css.h, ratio, finer) : null;
    if (!this.window) return new SceneScreen(view, page.width, page.height, ratio);
    const { screen } = this.window;
    if (canvas.width !== screen.w || canvas.height !== screen.h) canvas.width = screen.w, canvas.height = screen.h;
    return screen;
  }

  /** The last pass: the colours of pixel art, and the enlargement of the buffer over the page's canvas. */
  present(palette: PalettePass | null, night: boolean, slip: Slip | null): void {
    const { page, window } = this;
    if (!window) return palette?.apply(this.ctx, night);
    const { from, span } = window;
    if (palette) return palette.enlarge(this.ctx, page, from, span, night, slip?.body);
    page.imageSmoothingEnabled = !this.pixel;
    page.drawImage(this.ctx.canvas, from[0], from[1], span[0], span[1], 0, 0, page.canvas.width, page.canvas.height);
    slip?.lay(this.ctx.canvas, page, from[0], from[1], page.canvas.width / span[0], page.canvas.height / span[1]);
  }

  /** Where the land of a picture lies on the page; null: where it was. */
  place(screen: SceneScreen, zoom: number, turn: number): PictureAt | null {
    // css px: from the buffer through its window
    const { window } = this, per = window ? screen.zoom / zoom : this.ratio, [cx, cy] = window?.from ?? [0, 0];
    const [x, y] = screen.at(0, 0, 0), at = { x: (x - cx) / per, y: (y - cy) / per, zoom, turn }, key = `${at.x} ${at.y} ${at.zoom} ${at.turn}`;
    if (key === this.told) return null;
    this.told = key;
    return at;
  }

  /** The page's canvas and the buffer. */
  get bytes(): number {
    const of = (c: { width: number; height: number }) => c.width * c.height * 4, { page, ctx } = this;
    return of(page.canvas) + (ctx === page ? 0 : of(ctx.canvas));
  }
}
