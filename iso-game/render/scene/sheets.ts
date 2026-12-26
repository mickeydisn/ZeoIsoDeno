/**
 * The sheets of the scene: known by their configs, opened the first time one of their labels is drawn. A sheet is open
 * only while the cells asked of it are cut: one of a house takes 80 MB, nine tenths of it empty, and a town draws from
 * hundreds of them. What stays is each cell drawn, cut to what it holds.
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
  /** Megabytes once open, from its config. */
  mb: number;
  /** Whole names to cut as soon as it opens: asked and not there; standing somewhere in the town (else it would be opened again for each). */
  wanted: Set<string>;
  ahead: Set<string>;
  /** Cells are being cut from it: not to be closed. */
  busy?: boolean;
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
interface Kept extends Cell {
  /** The side of the view it was last asked in, counted from the start. */
  turn: number;
  /** A picture of the buildings: it can be cut again. */
  town: boolean;
}

const NEXT: Record<SceneDir, SceneDir> = { N: "NW", W: "SW", S: "SE", E: "NE", NE: "NE", NW: "NW", SW: "SW", SE: "SE" };
const NAME = /^(.*?)_(NE|NW|SE|SW|N|E|S|W)(?:_(\d+))?$/;
/** Megabytes of sheets left open: the small ones (people, plants), asked again and again. */
const MAX_MB = 48;
/** Megabytes of cells; above, those of the buildings not seen for two turns of the view are let go. */
const MAX_CELLS_MB = 300;
/** Sheets opened at the same time, and their megabytes: a whole town at once stopped the game for a second. */
const AT_ONCE = 3, AT_ONCE_MB = 170;
/** Milliseconds of cutting in a row, between two pictures. */
const SLICE = 4;
/** Px of a cell of people or beasts, at most: the vehicles are larger. */
const PERSON = 32_000;
/** Side of a square of the outline, sheet px. */
const STEP = 8;

export class SceneSheets {
  private labels = new Map<string, Label>();
  private sheets = new Map<string, Sheet>();
  private cells = new Map<string, Kept>();
  private missing = new Set<string>();
  /** Of the open sheets, and of the cells. */
  bytes = 0;
  cellBytes = 0;
  private turn = 0;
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
        if (!sheet) this.sheets.set(src, sheet = { url: `${this.origin}/${assetSrcPath(src)}`, state: "known", mb: 0, wanted: new Set(), ahead: new Set() });
        const cells = new Map<string, { col: number; row: number }>();
        let frames = 1;
        for (const c of assetImageCells(g.imgType, image, i)) {
          cells.set(c.frame === undefined ? c.dir : `${c.dir}_${c.frame}`, c);
          if (!c.frame) cells.set(c.dir, c);
          frames = Math.max(frames, (c.frame ?? 0) + 1);
          sheet.mb = Math.max(sheet.mb, (c.col + 1) * w * (c.row + 1) * h * 4 / 1e6);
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

  /** Cuts these whole names (`named`) ahead: a building about to grow shows no hole. */
  bring(names: Iterable<string>): void {
    for (const name of names) {
      const l = !this.cells.has(name) && this.read(name).l;
      if (l) l.sheet.wanted.add(name), l.sheet.state === "ready" ? void this.settle(l.sheet) : this.load(l.sheet);
    }
  }

  /** What stands somewhere in the town, seen or not: opens nothing, but is cut with the rest when its sheet is open. */
  expect(names: Iterable<string>): void {
    const open = new Set<Sheet>();
    for (const name of names) {
      const known = this.cells.get(name), l = !known && this.read(name).l;
      if (known) known.town = true;
      else if (l) l.sheet.ahead.add(name), l.sheet.state === "ready" && open.add(l.sheet);
    }
    for (const sheet of open) this.settle(sheet);
  }

  /** The view turned, or the land is another one: what was expected is not any more. */
  turned(): void {
    this.turn++;
    for (const s of this.sheets.values()) s.ahead.clear();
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
    if (known) return known.turn = this.turn, known;
    const { label, l, dir, frame, filter } = this.read(name);
    if (!l) {
      if (!this.missing.has(label)) this.missing.add(label), this.on.missing(label);
      return null;
    }
    if (l.sheet.state === "ready") return this.keep(name);
    l.sheet.wanted.add(name);
    // a step of a walk: the others come next, and those of the other sides for someone who turns at each corner
    if (frame && !filter) for (const at of l.cells.keys()) if (/\d/.test(at) && (l.shape.cw * l.shape.ch <= PERSON || at.startsWith(`${dir}_`))) l.sheet.wanted.add(`${label}_${at}`);
    this.load(l.sheet);
    return null;
  }

  /** A whole name: its label, its side, its frame and its filter. */
  private read(name: string) {
    const hash = name.indexOf("#"), plain = hash < 0 ? name : name.slice(0, hash);
    const m = NAME.exec(plain), whole = this.labels.get(plain), label = whole ? plain : m?.[1] ?? plain;
    return { label, l: whole ?? this.labels.get(label), dir: (whole ? "NE" : m?.[2] ?? "NE") as SceneDir, frame: whole ? undefined : m?.[3], filter: hash < 0 ? "" : name.slice(hash + 1), still: hash < 0 && !(!whole && Number(m?.[3]) > 0) };
  }

  /** Cuts a cell from its open sheet, once. */
  private keep(name: string): Cell {
    const { label, l, dir, frame, filter, still } = this.read(name), { sheet } = l!;
    const at = l!.cells.get(`${dir}_${frame}`) ?? l!.cells.get(dir) ?? l!.cells.get(NEXT[dir]) ?? [...l!.cells.values()][0];
    const { outline, ...cell } = this.cut(l!, at.col, at.row, filter);
    if (still) this.on.outline(label, dir, outline);
    const kept: Kept = { ...cell, turn: this.turn, town: sheet.ahead.delete(name) };
    this.cells.set(name, kept);
    this.cellBytes += room(kept);
    return kept;
  }

  /** Cuts what an open sheet was asked for, a little between two pictures, then closes the sheets that are too many. */
  private async settle(sheet: Sheet): Promise<void> {
    if (sheet.busy) return;
    sheet.busy = true;
    try {
      const [wanted, ahead] = [sheet.wanted, sheet.ahead], next = (): string | undefined => (wanted.size || this.cellBytes > MAX_CELLS_MB * 1e6 ? wanted : ahead).values().next().value;
      let start = performance.now();
      for (let name = next(); name !== undefined; name = next()) {
        if (!this.cells.has(name)) this.keep(name);
        wanted.delete(name), ahead.delete(name);
        if (performance.now() - start < SLICE) continue;
        await new Promise((r) => setTimeout(r));
        start = performance.now();
      }
    } finally {
      sheet.busy = false;
      this.close();
    }
  }

  /** Closes the largest sheets when too many are open: what they were asked for is cut. */
  private close(): void {
    if (this.bytes <= MAX_MB * 1e6) return;
    for (const s of [...this.sheets.values()].filter((s) => s.state === "ready" && !s.busy).sort((a, b) => weight(b.bitmap) - weight(a.bitmap))) {
      this.bytes -= weight(s.bitmap);
      s.bitmap!.close();
      s.bitmap = undefined;
      s.state = "known";
      if (this.bytes <= MAX_MB * 1e6) return;
    }
  }

  /**
   * Too many cells: lets go of the pictures of the buildings last seen two turns ago or more, the oldest first; called
   * now and then. Never one seen from this side: it may be on the screen, or in a picture of the ground to repair; nor
   * from the one before: the player turns back.
   */
  tidy(): void {
    if (this.cellBytes < MAX_CELLS_MB * 1e6) return;
    for (const [name, cell] of [...this.cells].filter(([, c]) => c.town && c.turn < this.turn - 1).sort((a, b) => a[1].turn - b[1].turn)) {
      // not closed: a sprite may still show it
      this.cells.delete(name);
      this.cellBytes -= room(cell);
      if (this.cellBytes < MAX_CELLS_MB * 0.8e6) return;
    }
  }

  private waiting: Sheet[] = [];
  private opening = 0;
  private openingMB = 0;

  /** Opens it in its turn. */
  private load(sheet: Sheet): void {
    if (sheet.state !== "known") return;
    sheet.state = "waiting";
    this.waiting.push(sheet);
    this.openNext();
  }

  private openNext(): void {
    while (this.waiting.length && (!this.opening || (this.opening < AT_ONCE && this.openingMB + this.waiting[0].mb <= AT_ONCE_MB))) {
      const sheet = this.waiting.shift()!;
      this.opening++;
      this.openingMB += sheet.mb;
      sheet.state = "loading";
      this.open(sheet).catch((e) => {
        sheet.state = "failed";
        log.error(`Sheet not loaded: ${sheet.url}`, e);
      }).finally(() => {
        this.opening--;
        this.openingMB -= sheet.mb;
        this.openNext();
      });
    }
  }

  private async open(sheet: Sheet): Promise<void> {
    const file = await this.fetch(sheet), size = sheet.solid ? null : await pngSize(file);
    // before the sheet itself: never two of its size at a time
    if (size) sheet.solid = await solidOf(file, size);
    const bitmap = await createImageBitmap(file);
    sheet.solid ??= await solidOf(file, bitmap);
    sheet.bitmap = bitmap;
    this.bytes += weight(bitmap);
    sheet.state = "ready";
    await this.settle(sheet);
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
      const w = box.x1 - box.x0, h = box.y1 - box.y0, own = new OffscreenCanvas(w, h);
      own.getContext("2d", { willReadFrequently: true })!.drawImage(bitmap, sx + box.x0, sy + box.y0, w, h, 0, 0, w, h);
      const changed = colorVariation(own, canvasFilterStrToValue(filter));
      if (changed) cell.image = changed;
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
async function solidOf(file: Blob, sheet: { width: number; height: number }): Promise<{ w: number; alpha: Uint8Array }> {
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
const room = ({ box }: Cell): number => (box.x1 - box.x0) * (box.y1 - box.y0) * 4;

/** The size of a picture, from the first bytes of its file; null: not a PNG. */
export async function pngSize(file: Blob): Promise<{ width: number; height: number } | null> {
  const head = new DataView(await file.slice(0, 24).arrayBuffer());
  return head.byteLength === 24 && head.getUint32(0) === 0x89504e47 ? { width: head.getUint32(16), height: head.getUint32(20) } : null;
}
