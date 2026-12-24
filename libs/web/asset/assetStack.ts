/// <reference lib="dom" />
/**
 * Draws stacks of assets `{ key, keyR, h, sufix, off }` (a building tile's
 * variant) in iso on a canvas, as the game does: the asset turned with the
 * tile's rotation (`rotated()` of the building engine, never a copy), coloured
 * by its sufix (`@iso-engine/asset/sufix.ts`), at height h, moved by off, the
 * cell placed over the tile as `@iso-engine/iso/placement.ts` says, and in
 * the game's order (far first, then by level).
 *
 *   const images = new AssetImages(labels, (src) => imageUrl(src), () => redraw());
 *   const sprites = stackSprites(variant.assets, rotation, { x: 0, y: 0 });
 *   drawSprites(ctx, images, sprites, { x: 200, y: 300, scale: 2 });
 *
 * The layout functions are pure (tested in libs/tests/assetStack_test.ts);
 * AssetImages and the draw functions need a canvas.
 * Used by the Building Asset Editor (tiles, building, thumbnails) and the Asset Manager.
 */
import { rotated } from "@iso-engine/generator/building/place.ts";
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import { applySufix } from "@iso-engine/asset/sufix.ts";
import {
  ASSET_DRAW_H,
  ASSET_DRAW_OFFSET_X,
  ASSET_DRAW_OFFSET_Y,
  ASSET_DRAW_W,
  ISO_LVL_SCALE,
  ISO_TILE_STEP_X,
  ISO_TILE_STEP_Y,
} from "@iso-engine/iso/placement.ts";
import { ASSET_CELL_H, ASSET_CELL_W } from "@iso-engine/config/paths.ts";
import { BitmapCache } from "../http.ts";

/** One asset of a stack (a TileAsset). */
export interface StackAsset {
  key: string;
  keyR?: number;
  h?: number;
  sufix?: string;
  off?: { x: number; y: number };
}

export interface Pt {
  x: number;
  y: number;
}

/** Screen offset (scale 1) of map point (x, y, z) from the projection of (0, 0, 0). */
export function isoPoint(x: number, y: number, z = 0): Pt {
  return {
    x: ISO_TILE_STEP_X * (x - y),
    y: -ISO_TILE_STEP_Y * (x + y) - z * ISO_LVL_SCALE,
  };
}

/** The floor diamond of map cell (x, y): bottom, right, top, left vertices (scale 1). */
export const tileDiamond = (x: number, y: number): [Pt, Pt, Pt, Pt] =>
  [isoPoint(x, y), isoPoint(x + 1, y), isoPoint(x + 1, y + 1), isoPoint(x, y + 1)];

/**
 * The middle of side `side` (0 N, 1 E, 2 S, 3 W: the building faces, N = y - 1)
 * of cell (x, y), and the direction pointing out of the tile (scale 1).
 */
export function edgeMiddle(x: number, y: number, side: number): { at: Pt; out: Pt } {
  const [b, r, t, l] = tileDiamond(x, y);
  const [p, q] = [[b, r], [r, t], [t, l], [l, b]][((side % 4) + 4) % 4];
  const at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const c = { x: (b.x + t.x) / 2, y: (b.y + t.y) / 2 };
  const len = Math.hypot(at.x - c.x, at.y - c.y) || 1;
  return { at, out: { x: (at.x - c.x) / len, y: (at.y - c.y) / len } };
}

/** An asset of a stack, placed: what to draw where (scale 1, from the projection of (0, 0, 0)). */
export interface Sprite {
  /** Index of the asset in its stack (and of the stack, when several are drawn). */
  index: number;
  stack: number;
  /** The Asset Manager label, the direction (NE...), the sufix after `#` ("" none). */
  label: string;
  dir: string;
  sufix: string;
  /** The drawn cell: top-left and size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Paint order: depth descending (far first), then lvl ascending. */
  depth: number;
  lvl: number;
}

/** Splits a rotated key: "wallBlock_NE#H4_S20" -> { label, dir: "NE", sufix: "#H4_S20" }. */
export function splitKey(key: string): { label: string; dir: string; sufix: string } {
  const label = itemAsset(key);
  const m = /_(NE|NW|SE|SW)(?=#|$)/.exec(key.slice(label.length));
  const hash = key.indexOf("#");
  return { label, dir: m?.[1] ?? "NE", sufix: hash >= 0 ? key.slice(hash) : "" };
}

/**
 * The sprites of map items already turned (`{ key: "wall_NE#H4", lvl, off }`, what the
 * building's actions put on a tile) on tile (x, y), in stack order.
 */
export function itemSprites(
  items: readonly { key: string; lvl?: number; off?: { x: number; y: number } }[],
  at: Pt = { x: 0, y: 0 },
  stack = 0,
): Sprite[] {
  const out: Sprite[] = [];
  items.forEach((item, index) => {
    if (!item.key) return;
    const { label, dir, sufix } = splitKey(item.key);
    const ox = item.off?.x ?? 0, oy = item.off?.y ?? 0;
    const p = isoPoint(at.x + ox, at.y + oy, item.lvl ?? 0);
    out.push({
      index,
      stack,
      label,
      dir,
      sufix,
      x: p.x + ASSET_DRAW_OFFSET_X,
      y: p.y + ASSET_DRAW_OFFSET_Y,
      w: ASSET_DRAW_W,
      h: ASSET_DRAW_H,
      depth: at.x + ox + at.y + oy,
      lvl: item.lvl ?? 0,
    });
  });
  return out;
}

/**
 * The sprites of a stack of assets on tile (x, y), turned by quarter turn `r`
 * (`rotated()` of the building engine), in stack order. `stack`: an id copied into
 * each sprite (to tell stacks apart).
 */
export function stackSprites(assets: readonly StackAsset[], r: number, at: Pt = { x: 0, y: 0 }, stack = 0): Sprite[] {
  const items = assets.map((asset) => {
    const a = asset.key ? rotated(asset, r) : asset;
    return { key: a.key ?? "", lvl: a.h ?? 0, off: a.off };
  });
  return itemSprites(items, at, stack);
}

/** Sprites of several tiles in the game's paint order (far first, then by level; stable). */
export const paintOrder = (sprites: Sprite[]): Sprite[] =>
  sprites.map((s, i) => ({ s, i })).sort((a, b) => (b.s.depth - a.s.depth) || (a.s.lvl - b.s.lvl) || (a.i - b.i)).map((e) => e.s);

/** The box of `sprites` (scale 1); null when empty. */
export function spritesBox(sprites: readonly Sprite[]): { x: number; y: number; w: number; h: number } | null {
  if (!sprites.length) return null;
  const x0 = Math.min(...sprites.map((s) => s.x)), y0 = Math.min(...sprites.map((s) => s.y));
  const x1 = Math.max(...sprites.map((s) => s.x + s.w)), y1 = Math.max(...sprites.map((s) => s.y + s.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ---------- images (canvas) ----------

type Img = HTMLCanvasElement | OffscreenCanvas;

/**
 * The cells of the asset labels, cut from their PNG as the game cuts them
 * (one 192x224 cell), coloured by a sufix; loaded on demand, cached. `onLoad`
 * is called when a cell asked for earlier is ready (redraw then).
 */
export class AssetImages {
  private readonly byLabel = new Map<string, AssetLabelInfo>();
  private readonly sheets = new BitmapCache();
  private readonly cells = new Map<string, Img | null>();
  private readonly pending = new Set<string>();

  constructor(
    labels: readonly AssetLabelInfo[],
    private readonly urlOf: (src: string) => string,
    private readonly onLoad: () => void = () => {},
  ) {
    this.setLabels(labels);
  }

  setLabels(labels: readonly AssetLabelInfo[]): void {
    this.byLabel.clear();
    for (const l of labels) this.byLabel.set(l.label, l);
    this.cells.clear();
    this.sheets.clear();
  }

  info(label: string): AssetLabelInfo | undefined {
    return this.byLabel.get(label);
  }

  has(label: string): boolean {
    return this.byLabel.has(label);
  }

  /** The cell of `label` in direction `dir` with `sufix`; null while loading or when unknown (then a placeholder is drawn). */
  get(label: string, dir: string, sufix = ""): Img | null {
    const key = `${label}_${dir}${sufix}`;
    if (this.cells.has(key)) return this.cells.get(key)!;
    if (!this.pending.has(key)) {
      this.pending.add(key);
      void this.load(label, dir, sufix).then((img) => {
        this.cells.set(key, img);
        this.pending.delete(key);
        this.onLoad();
      });
    }
    return null;
  }

  /** Whether the pixel (px, py) of the cell (in cell px, 192x224) is drawn: for clicks on the stage. */
  opaqueAt(label: string, dir: string, sufix: string, px: number, py: number): boolean {
    const img = this.cells.get(`${label}_${dir}${sufix}`);
    if (!img) return true;
    const x = Math.floor(px), y = Math.floor(py);
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return false;
    const ctx = img.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null;
    return !!ctx && ctx.getImageData(x, y, 1, 1).data[3] > 16;
  }

  private async load(label: string, dir: string, sufix: string): Promise<Img | null> {
    const info = this.byLabel.get(label);
    if (!info) return null;
    // Missing direction: the game tries the others (drawAsset.ts).
    const cell = info.cells[dir] ?? info.cells.NE ?? Object.values(info.cells)[0];
    if (!cell) return null;
    try {
      const sheet = await this.sheets.get(this.urlOf(info.src));
      const out = document.createElement("canvas");
      out.width = ASSET_CELL_W;
      out.height = ASSET_CELL_H;
      const ctx = out.getContext("2d", { willReadFrequently: true })!;
      // A cell bigger than the tools' one is shrunk into it whole, standing on its bottom; the others are as cut.
      const k = Math.min(1, ASSET_CELL_W / info.w, ASSET_CELL_H / info.h);
      const big = k < 1, w = info.w * k, h = info.h * k;
      ctx.drawImage(sheet, info.w * cell.col, info.h * cell.row, info.w, info.h, big ? (ASSET_CELL_W - w) / 2 : 0, big ? ASSET_CELL_H - h : 0, w, h);
      if (sufix) {
        const data = ctx.getImageData(0, 0, out.width, out.height);
        if (applySufix(data.data, sufix)) ctx.putImageData(data, 0, 0);
      }
      return out;
    } catch {
      return null;
    }
  }
}

export interface DrawView {
  /** Screen position of the projection of (0, 0, 0), and the zoom. */
  x: number;
  y: number;
  scale: number;
}

/** Draws sprites (already in paint order) on `ctx`; an unknown or missing asset is a dashed box with its label. */
export function drawSprites(ctx: CanvasRenderingContext2D, images: AssetImages, sprites: readonly Sprite[], view: DrawView, alpha = 1): void {
  ctx.save();
  ctx.imageSmoothingEnabled = view.scale < 1;
  for (const s of sprites) {
    const x = view.x + s.x * view.scale, y = view.y + s.y * view.scale;
    const w = s.w * view.scale, h = s.h * view.scale;
    const img = images.get(s.label, s.dir, s.sufix);
    ctx.globalAlpha = alpha;
    if (img) ctx.drawImage(img, x, y, w, h);
    else if (!images.has(s.label)) {
      // Unknown label: a box standing on its anchor (the tile's bottom vertex, at its height).
      const cx = x + w / 2, by = y - ASSET_DRAW_OFFSET_Y * view.scale - 8 * view.scale;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#e0604a";
      ctx.strokeRect(cx - 14 * view.scale, by - 30 * view.scale, 28 * view.scale, 30 * view.scale);
      ctx.setLineDash([]);
      ctx.fillStyle = "#e0604a";
      ctx.font = `${Math.max(9, 10 * view.scale)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("?", cx, by - 10 * view.scale);
    }
  }
  ctx.restore();
}

/** The sprite under screen point (px, py), topmost first (its drawn pixels only, once loaded). */
export function spriteAt(images: AssetImages, sprites: readonly Sprite[], view: DrawView, px: number, py: number): Sprite | null {
  for (let i = sprites.length - 1; i >= 0; i--) {
    const s = sprites[i];
    const x = view.x + s.x * view.scale, y = view.y + s.y * view.scale;
    const w = s.w * view.scale, h = s.h * view.scale;
    if (px < x || py < y || px >= x + w || py >= y + h) continue;
    const cx = ((px - x) / w) * ASSET_CELL_W, cy = ((py - y) / h) * ASSET_CELL_H;
    if (images.opaqueAt(s.label, s.dir, s.sufix, cx, cy)) return s;
  }
  return null;
}

/** A small picture of one stack (the first variant of a tile, a list thumbnail): drawn into `canvas`, fitted. */
export function drawStackThumb(canvas: HTMLCanvasElement, images: AssetImages, assets: readonly StackAsset[], r = 0): void {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sprites = paintOrder(stackSprites(assets, r));
  const box = spritesBox(sprites);
  if (!box) return;
  // Fit the tile footprint (64 px wide) plus what rises above it.
  const scale = Math.min(canvas.width / box.w, canvas.height / box.h);
  drawSprites(ctx, images, sprites, {
    x: canvas.width / 2 - (box.x + box.w / 2) * scale,
    y: canvas.height - (box.y + box.h) * scale,
    scale,
  });
}
