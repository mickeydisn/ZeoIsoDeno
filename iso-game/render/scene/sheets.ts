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
  state: "known" | "waiting" | "loading" | "ready" | "failed";
  /** The file, kept: the picture is opened again from it. */
  file?: Blob;
  /** The whole picture, in memory only while cells are cut from it: all of them open took 1.5 GB, and the drawing stopped. */
  bitmap?: ImageBitmap;
  /** How solid each STEP x STEP px of the sheet is: read once, a read for each cell would stop the drawing. */
  solid?: { w: number; alpha: Uint8Array };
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

/** A cell ready to be drawn. `image` holds its `box` only: the px (x, y) of the cell is at (sx + x, sy + y) of it. */
export interface Cell {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  shape: CellShape;
  /** The part of the cell that holds something, sheet px. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

const NEXT: Record<SceneDir, SceneDir> = { N: "NW", W: "SW", S: "SE", E: "NE", NE: "NE", NW: "NW", SW: "SW", SE: "SE" };
const NAME = /^(.*?)_(NE|NW|SE|SW|N|E|S|W)(?:_(\d+))?$/;
/** Megabytes of open sheets; above, those no cell was cut from for IDLE_MS are closed. */
const MAX_MB = 200, IDLE_MS = 1000;
/** Sheets opened at the same time: a whole town at once stopped the game for a second. */
const AT_ONCE = 3;
/** Side of a square of the outline, sheet px. */
const STEP = 8;

export class SceneSheets {
  private labels = new Map<string, Label>();
  private sheets = new Map<string, Sheet>();
  private cells = new Map<string, Cell | null>();
  private missing = new Set<string>();
  bytes = 0;
  /** Where the cells are cut: in plain memory, so the whole sheet never goes to the graphics card. */
  private bench = new OffscreenCanvas(1, 1);
  private bench2d = this.bench.getContext("2d", { willReadFrequently: true })!;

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

  /** Brings the files only: they are opened when something is drawn from them. */
  preload(labels: string[]): void {
    for (const l of labels) {
      const found = this.labels.get(l);
      if (found) this.fetch(found.sheet).catch(() => {}); // told when it is opened
    }
  }

  get count(): number {
    return [...this.sheets.values()].filter((s) => s.state === "ready").length;
  }

  /** The sheets asked for that are not there yet. */
  get left(): number {
    return this.waiting.length + this.opening;
  }

  /** The cell of a label, or null when it is not loaded yet (asked for now) or unknown. */
  cell(label: string, dir: SceneDir, frame = 0): Cell | null {
    // a frame of a sheet being opened again: the still picture meanwhile
    return (frame ? this.named(`${label}_${dir}_${frame}`) : null) ?? this.named(`${label}_${dir}`);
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

  /** Closes the sheets not in use when too many are open; called now and then. The cells already cut stay. */
  tidy(now: number): void {
    if (this.bytes < MAX_MB * 1e6) return;
    for (const s of [...this.sheets.values()].filter((s) => s.state === "ready" && now - s.used > IDLE_MS).sort((a, b) => a.used - b.used)) {
      this.bytes -= weight(s.bitmap);
      s.bitmap!.close();
      s.bitmap = undefined;
      s.state = "known";
      if (this.bytes < MAX_MB * 0.7e6) return;
    }
  }

  private waiting: Sheet[] = [];
  private opening = 0;

  /** Opens it in its turn. */
  private load(sheet: Sheet): void {
    if (sheet.state !== "known") return;
    sheet.state = "waiting";
    this.waiting.push(sheet);
    this.openNext();
  }

  private openNext(): void {
    while (this.opening < AT_ONCE && this.waiting.length) {
      const sheet = this.waiting.shift()!;
      this.opening++;
      sheet.state = "loading";
      this.open(sheet).catch((e) => {
        sheet.state = "failed";
        log.error(`Sheet not loaded: ${sheet.url}`, e);
      }).finally(() => {
        this.opening--;
        this.openNext();
      });
    }
  }

  private async open(sheet: Sheet): Promise<void> {
    const file = await this.fetch(sheet), bitmap = await createImageBitmap(file);
    sheet.solid ??= await solidOf(file, bitmap);
    sheet.bitmap = bitmap;
    this.bytes += weight(bitmap);
    sheet.used = performance.now();
    sheet.state = "ready";
    this.on.loaded();
  }

  private async fetch(sheet: Sheet): Promise<Blob> {
    if (!sheet.file) {
      const response = await fetch(sheet.url);
      if (!response.ok) throw new Error(`status ${response.status}`);
      sheet.file = await response.blob();
    }
    return sheet.file;
  }

  private cut(l: Label, col: number, row: number, filter: string): Cell & { outline: CellOutline } {
    const { cw, ch } = l.shape, sx = col * cw, sy = row * ch, bitmap = l.sheet.bitmap!;
    // the outline, from a small copy of the cell
    const cols = Math.ceil(cw / STEP), rows = Math.ceil(ch / STEP);
    const alphas = new Uint8Array(cols * rows), solid = l.sheet.solid!, fromX = Math.floor(sx / STEP), fromY = Math.floor(sy / STEP);
    let x0 = cols, y0 = rows, x1 = 0, y1 = 0;
    for (let i = 0; i < alphas.length; i++) {
      alphas[i] = solid.alpha[(fromY + Math.floor(i / cols)) * solid.w + fromX + i % cols] ?? 0;
      if (!alphas[i]) continue;
      const x = i % cols, y = (i - x) / cols;
      x0 = Math.min(x0, x), x1 = Math.max(x1, x + 1), y0 = Math.min(y0, y), y1 = Math.max(y1, y + 1);
    }
    const pad = (v: number, max: number) => Math.max(0, Math.min(max, v * STEP));
    const box = x1 > x0 ? { x0: pad(x0 - 1, cw), y0: pad(y0 - 1, ch), x1: pad(x1 + 1, cw), y1: pad(y1 + 1, ch) } : { x0: 0, y0: 0, x1: 1, y1: 1 };
    const cell: Cell & { outline: CellOutline } = {
      image: this.copy(bitmap, sx + box.x0, sy + box.y0, box.x1 - box.x0, box.y1 - box.y0),
      sx: -box.x0,
      sy: -box.y0,
      shape: l.shape,
      box,
      outline: outlineOf(l.shape, STEP, cols, alphas),
    };
    if (filter) {
      const own = new OffscreenCanvas(cw, ch);
      own.getContext("2d", { willReadFrequently: true })!.drawImage(bitmap, sx, sy, cw, ch, 0, 0, cw, ch);
      const changed = colorVariation(own, canvasFilterStrToValue(filter));
      if (changed) Object.assign(cell, { image: changed, sx: 0, sy: 0 });
    }
    return cell;
  }

  private copy(from: ImageBitmap, x: number, y: number, w: number, h: number): ImageBitmap {
    this.bench.width = w;
    this.bench.height = h;
    this.bench2d.drawImage(from, x, y, w, h, 0, 0, w, h);
    return this.bench.transferToImageBitmap();
  }
}

/** Read from the file again: that is done beside the drawing, making an open picture smaller would stop it. */
async function solidOf(file: Blob, sheet: ImageBitmap): Promise<{ w: number; alpha: Uint8Array }> {
  const w = Math.ceil(sheet.width / STEP), h = Math.ceil(sheet.height / STEP);
  const tiny = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
  const ctx = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(tiny, 0, 0);
  tiny.close();
  const rgba = ctx.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  return { w, alpha };
}
const weight = (b?: ImageBitmap): number => b ? b.width * b.height * 4 : 0;
