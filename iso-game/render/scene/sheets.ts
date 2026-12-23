/**
 * The sheets of the scene: known by their configs, loaded the first time one of their labels is drawn, and drawn
 * straight from the sheet (no canvas per cell: all of them at once would take gigabytes).
 */
import {
  type TypeAssetGroupConfig,
  type TypeAssetImageConfig,
  assetCellSize,
  assetImageCells,
  assetImageSrc,
  assetSrcPath,
} from "@iso-engine/asset/sheetConfig.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import type { CellShape } from "@iso-engine/iso/cell.ts";
import { type CellOutline, outlineOf } from "@iso-engine/iso/pick.ts";
import { log } from "@iso-engine/core/log.ts";
import type { SceneDir } from "@iso-game/protocol/scene.ts";
import { colorVariation } from "../asset/assetUtils.ts";

/**
 * Where the ground is in a cell, as the sheet tools write it: an IMAGE's anchor is the middle of its whole footprint
 * (singleSheet.ts); a GROUP's is the front corner of one tile, whose middle is half a tile higher (isoLife/sheet.ts).
 */
type GroupConfig = TypeAssetGroupConfig & { anchor?: [number, number] };
type ImageConfig = TypeAssetImageConfig & { anchor?: [number, number] };
const centreOf = (g: GroupConfig, image: ImageConfig): [number, number] | undefined =>
  image.anchor ?? (g.anchor && [g.anchor[0], g.anchor[1] - 32]);

interface Sheet {
  url: string;
  state: "known" | "loading" | "ready" | "failed";
  bitmap?: ImageBitmap;
  /** Half size, for the small zooms. */
  half?: ImageBitmap;
  used: number;
}
interface Label {
  sheet: Sheet;
  shape: CellShape;
  /** "NE" or "NE_2" -> column, row. */
  cells: Map<string, { col: number; row: number }>;
  frames: number;
  anim: ImageConfig["anim"];
  whole?: boolean;
}

/** A cell ready to be drawn: `image` from (sx, sy), `k` px of `image` for one px of the sheet. */
export interface Cell {
  image: CanvasImageSource;
  half?: ImageBitmap;
  sx: number;
  sy: number;
  shape: CellShape;
  /** The part of the cell that holds something, sheet px. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

const NEXT: Record<SceneDir, SceneDir> = { N: "NW", W: "SW", S: "SE", E: "NE", NE: "NE", NW: "NW", SW: "SW", SE: "SE" };
const NAME = /^(.*?)_(NE|NW|SE|SW|N|E|S|W)(?:_(\d+))?$/;
/** Sheets not drawn for this long are let go when memory is short. */
const IDLE_MS = 30_000;
const MAX_MB = 400;
/** Side of a square of the outline, sheet px. */
const STEP = 8;

export class SceneSheets {
  private labels = new Map<string, Label>();
  private sheets = new Map<string, Sheet>();
  private cells = new Map<string, Cell | null>();
  private missing = new Set<string>();
  bytes = 0;

  constructor(
    private origin: string,
    private on: {
      /** A sheet arrived: draw again. */
      loaded: () => void;
      missing: (label: string) => void;
      outline: (label: string, dir: SceneDir, outline: CellOutline) => void;
    },
  ) {}

  /** Learns the labels of these groups; loads nothing. */
  learn(groups: GroupConfig[]): void {
    for (const g of groups) {
      const { w, h } = assetCellSize(g);
      (g.images ?? []).forEach((image: ImageConfig, i) => {
        const src = assetImageSrc(g, image);
        let sheet = this.sheets.get(src);
        if (!sheet) this.sheets.set(src, sheet = { url: `${this.origin}/${assetSrcPath(src)}`, state: "known", used: 0 });
        const cells = new Map<string, { col: number; row: number }>();
        let frames = 1;
        for (const c of assetImageCells(g.imgType, image, i)) {
          cells.set(c.frame === undefined ? c.dir : `${c.dir}_${c.frame}`, c);
          if (!c.frame) cells.set(c.dir, c);
          frames = Math.max(frames, (c.frame ?? 0) + 1);
        }
        const centre = centreOf(g, image);
        this.labels.set(image.label, { sheet, shape: centre ? { cw: w, ch: h, centre } : { cw: w, ch: h }, cells, frames, anim: image.anim, whole: image.whole });
      });
    }
  }

  /** The moving parts of a building's picture, if it has some. */
  anim(label: string): ImageConfig["anim"] {
    return this.labels.get(label)?.anim;
  }
  /** Is it a whole picture, to draw in the place of the one under it? */
  whole(label: string): boolean {
    return this.labels.get(label)?.whole ?? false;
  }
  has(label: string): boolean {
    return this.labels.has(label);
  }

  frames(label: string): number {
    return this.labels.get(label)?.frames ?? 1;
  }

  preload(labels: string[]): void {
    for (const l of labels) {
      const found = this.labels.get(l);
      if (found) this.load(found.sheet);
    }
  }

  get count(): number {
    return [...this.sheets.values()].filter((s) => s.state === "ready").length;
  }

  /** The cell of a label, or null when it is not loaded yet (asked for now) or unknown. */
  cell(label: string, dir: SceneDir, frame = 0): Cell | null {
    return this.named(frame ? `${label}_${dir}_${frame}` : `${label}_${dir}`);
  }

  /** The same from a whole name, `<label>_<DIR>[_<frame>][#<filter>]`, as the land's things are written. */
  named(name: string): Cell | null {
    const known = this.cells.get(name);
    if (known) return known;
    const hash = name.indexOf("#"), plain = hash < 0 ? name : name.slice(0, hash);
    const m = NAME.exec(plain), whole = this.labels.get(plain);
    const label = whole ? plain : m?.[1] ?? plain, dir = (whole ? "NE" : m?.[2] ?? "NE") as SceneDir;
    const l = whole ?? this.labels.get(label);
    if (!l) {
      if (!this.missing.has(label)) this.missing.add(label), this.on.missing(label);
      return null;
    }
    l.sheet.used = performance.now();
    if (l.sheet.state !== "ready") return this.load(l.sheet), null;
    const at = l.cells.get(`${dir}_${m?.[3]}`) ?? l.cells.get(dir) ?? l.cells.get(NEXT[dir]) ?? [...l.cells.values()][0];
    const cell = this.cut(l, at.col, at.row, hash < 0 ? "" : name.slice(hash + 1));
    if (hash < 0 && !(m?.[3] && whole === undefined && Number(m[3]) > 0)) this.on.outline(label, dir, cell.outline);
    this.cells.set(name, cell);
    return cell;
  }

  /** Keeps the drawn sheets from being let go; called now and then. */
  tidy(now: number): void {
    if (this.bytes < MAX_MB * 1e6) return;
    const used = new Set(this.touched);
    for (const s of this.sheets.values()) {
      if (s.state !== "ready" || used.has(s) || now - s.used < IDLE_MS) continue;
      this.bytes -= weight(s.bitmap) + weight(s.half);
      s.bitmap?.close();
      s.half?.close();
      s.bitmap = s.half = undefined;
      s.state = "known";
      for (const [name, c] of this.cells) if (c && this.sheetOf.get(c) === s) this.cells.delete(name);
      if (this.bytes < MAX_MB * 0.8e6) break;
    }
    this.touched.clear();
  }
  private sheetOf = new WeakMap<Cell, Sheet>();
  private touched = new Set<Sheet>();
  /** Said by the drawing for each picture it uses. */
  touch(cell: Cell): void {
    const s = this.sheetOf.get(cell);
    if (s) this.touched.add(s);
  }

  private load(sheet: Sheet): void {
    if (sheet.state !== "known") return;
    sheet.state = "loading";
    (async () => {
      const response = await fetch(sheet.url);
      if (!response.ok) throw new Error(`status ${response.status}`);
      sheet.bitmap = await createImageBitmap(await response.blob());
      const { width, height } = sheet.bitmap;
      sheet.half = await createImageBitmap(sheet.bitmap, { resizeWidth: Math.ceil(width / 2), resizeHeight: Math.ceil(height / 2), resizeQuality: "medium" });
      this.bytes += weight(sheet.bitmap) + weight(sheet.half);
      sheet.used = performance.now();
      sheet.state = "ready";
      this.on.loaded();
    })().catch((e) => {
      sheet.state = "failed";
      log.error(`Sheet not loaded: ${sheet.url}`, e);
    });
  }

  private cut(l: Label, col: number, row: number, filter: string): Cell & { outline: CellOutline } {
    const { cw, ch } = l.shape, sx = col * cw, sy = row * ch, bitmap = l.sheet.bitmap!;
    // the outline, from a small copy of the cell
    const cols = Math.ceil(cw / STEP), rows = Math.ceil(ch / STEP);
    const small = new OffscreenCanvas(cols, rows).getContext("2d", { willReadFrequently: true })!;
    small.drawImage(bitmap, sx, sy, cw, ch, 0, 0, cw / STEP, ch / STEP);
    const rgba = small.getImageData(0, 0, cols, rows).data, alphas = new Uint8Array(cols * rows);
    let x0 = cols, y0 = rows, x1 = 0, y1 = 0;
    for (let i = 0; i < alphas.length; i++) {
      alphas[i] = rgba[i * 4 + 3];
      if (!alphas[i]) continue;
      const x = i % cols, y = (i - x) / cols;
      x0 = Math.min(x0, x), x1 = Math.max(x1, x + 1), y0 = Math.min(y0, y), y1 = Math.max(y1, y + 1);
    }
    const pad = (v: number, max: number) => Math.max(0, Math.min(max, v * STEP));
    const box = x1 > x0 ? { x0: pad(x0 - 1, cw), y0: pad(y0 - 1, ch), x1: pad(x1 + 1, cw), y1: pad(y1 + 1, ch) } : { x0: 0, y0: 0, x1: 1, y1: 1 };
    const cell: Cell & { outline: CellOutline } = {
      image: bitmap,
      half: l.sheet.half,
      sx,
      sy,
      shape: l.shape,
      box,
      outline: outlineOf(l.shape, STEP, cols, alphas),
    };
    if (filter) {
      const own = new OffscreenCanvas(cw, ch);
      own.getContext("2d", { willReadFrequently: true })!.drawImage(bitmap, sx, sy, cw, ch, 0, 0, cw, ch);
      const changed = colorVariation(own, canvasFilterStrToValue(filter));
      if (changed) Object.assign(cell, { image: changed, half: undefined, sx: 0, sy: 0 });
    }
    this.sheetOf.set(cell, l.sheet);
    return cell;
  }
}

const weight = (b?: ImageBitmap): number => b ? b.width * b.height * 4 : 0;
