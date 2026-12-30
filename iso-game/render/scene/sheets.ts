/**
 * The sheets of the scene: known by their configs, opened the first time one of their labels is drawn. A sheet is open
 * only while the cells asked of it are cut: one of a house takes 80 MB, nine tenths of it empty, and a town draws from
 * hundreds of them. What stays is each cell drawn, cut to what it holds.
 */
import { cellAnchor } from "@iso-engine/iso/cell.ts";
import { cutBox, reduceCell, reducedCell, shapeOf, type Solid, STEP } from "@iso-engine/asset/pixelCells.ts";
import {
  type TypeAssetGroupConfig,
  type TypeAssetImageConfig,
  assetCellSize,
  assetImageCells,
  assetImageSrc,
  assetSrcPath,
  reducedSrcPath,
} from "@iso-engine/asset/sheetConfig.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import { isPhone, needsStrips, rowsOver, STRIP_ROWS } from "@iso-engine/asset/tallSheet.ts";
import { decodePngStrips, readPngChunk, SOLID_CHUNK } from "@iso-engine/raster/png.ts";
import type { CellShape } from "@iso-engine/iso/cell.ts";
import { type CellOutline, outlineOf } from "@iso-engine/iso/pick.ts";
import { log } from "@iso-engine/core/log.ts";
import { OUTPOST_SHEET, type OutpostCell, outpostCell } from "@iso-engine/generator/voxelBuilding/outpostSprite.ts";
import type { SceneDir } from "@iso-game/protocol/scene.ts";
import { colorVariation } from "../asset/assetUtils.ts";

type GroupConfig = TypeAssetGroupConfig & { anchor?: [number, number] };
type ImageConfig = TypeAssetImageConfig & { anchor?: [number, number] };

interface Sheet {
  url: string;
  /** `url` is the sheet made this many times smaller; `full` is then the sheet itself. */
  reduced?: number;
  full: string;
  state: "known" | "waiting" | "loading" | "ready" | "failed";
  /** The file, kept: the picture is opened again from it. */
  file?: Blob;
  /** The whole picture, in memory only while cells are cut from it: all of them open took 1.5 GB, and the drawing stopped. */
  bitmap?: ImageBitmap;
  /** A tall sheet, read in strips of rows (a phone, or a picture the browser does not open whole): drawn one by one. */
  strips?: { rows: number; parts: ImageBitmap[] };
  /** How solid each STEP x STEP px of the sheet is: read once, a read for each cell would stop the drawing. */
  solid?: Solid;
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
  /** Px of `image` for one px of the sheet, when less than 1: `sx`, `sy` and `box` stay in sheet px. */
  scale?: number;
  /** Its whole name (`named`), kept for its light mask. */
  name?: string;
  /** `image` is its whole reduced sheet, which stays open: nothing was copied, and copying it to an atlas gains nothing. */
  shared?: boolean;
}
interface Kept extends Cell {
  /** The side of the view it was last asked in, counted from the start. */
  turn: number;
  /** A picture of the buildings: it can be cut again. */
  town: boolean;
}

const NEXT: Record<SceneDir, SceneDir> = { N: "NW", W: "SW", S: "SE", E: "NE", NE: "NE", NW: "NW", SW: "SW", SE: "SE" };
const NAME = /^(.*?)_(NE|NW|SE|SW|N|E|S|W)(?:_(\d+))?$/;
/** A phone has little memory: it keeps less, and opens one sheet at a time. */
const PHONE = isPhone(navigator.userAgent, navigator.maxTouchPoints);
/** Megabytes of sheets left open: the small ones (people, plants), asked again and again. */
const MAX_MB = PHONE ? 24 : 48;
/** Megabytes of cells; above, those of the buildings not seen for two turns of the view are let go. */
const MAX_CELLS_MB = PHONE ? 100 : 300;
/** Sheets opened at the same time, and their megabytes: a whole town at once stopped the game for a second. */
const AT_ONCE = PHONE ? 1 : 3, AT_ONCE_MB = 170;
/** Milliseconds of cutting in a row, between two pictures. */
const SLICE = 4;
/** Cells cut ahead at most from reduced sheets: a late quarter may draw 20 000, few of which it will; more are only opened. */
const AHEAD = 2000;
/** Milliseconds spent drawing outpost tiles between two pictures. */
const DRAW_SLICE = 12;
/** Milliseconds between two looks at the outpost tiles another worker sends. */
const TOLD = 250;
/** Px of a cell of people or beasts, at most: the vehicles are larger. */
const PERSON = 32_000;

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
  /** Where a cell is made smaller, when `scale` is under 1. */
  private small: OffscreenCanvas | null = null;
  /** Some sheets are read made smaller: they weigh little, so they stay open rather than be read again. */
  private lean = false;

  constructor(
    private origin: string,
    private on: {
      /** A sheet arrived: draw again. */
      loaded: () => void;
      missing: (label: string) => void;
      outline: (label: string, dir: SceneDir, outline: CellOutline) => void;
    },
    /** Size the cells are kept at, part of the sheet's (1, 0.5, 1/4 or 1/6): less memory, drawn pixel by pixel. */
    readonly scale = 1,
  ) {}

  /** Pixel art: hard edges, strong colours, one px of a cell for one of the canvas. */
  get art(): boolean {
    return this.scale <= 0.25;
  }

  private halves = new WeakMap<Cell, Map<number, Cell>>();

  /** Pixel art seen from far: a kept cell `n` times smaller again, hard edges, its blocks counted from the anchor. Null: not made yet, and `may` it be made now is false. */
  halved(cell: Cell, n: number, may?: true): Cell;
  halved(cell: Cell, n: number, may: boolean): Cell | null;
  halved(cell: Cell, n: number, may = true): Cell | null {
    if (n <= 1) return cell;
    let known = this.halves.get(cell);
    if (!known) this.halves.set(cell, known = new Map());
    let small = known.get(n);
    if (small) return small;
    if (!may) return null;
    const s = cell.scale ?? 1, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const w = Math.round((box.x1 - box.x0) * s), h = Math.round((box.y1 - box.y0) * s);
    const before = (v: number) => ((-Math.round(v * s) % n) + n) % n, dx = before(ax - box.x0), dy = before(ay - box.y0);
    const W = Math.ceil((w + dx) / n) * n, H = Math.ceil((h + dy) / n) * n;
    const from = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
    from.drawImage(cell.image, (cell.sx + box.x0) * s, (cell.sy + box.y0) * s, w, h, dx, dy, w, h);
    const reduced = reduceCell(from.getImageData(0, 0, W, H).data, W, H, n, false);
    const out = new OffscreenCanvas(reduced.width, reduced.height), ctx = out.getContext("2d")!;
    const picture = ctx.createImageData(reduced.width, reduced.height);
    picture.data.set(reduced.data);
    ctx.putImageData(picture, 0, 0);
    const x0 = box.x0 - Math.round(dx / s), y0 = box.y0 - Math.round(dy / s);
    small = { image: out.transferToImageBitmap(), sx: -x0, sy: -y0, shape: cell.shape, box: { x0, y0, x1: x0 + Math.round(W / s), y1: y0 + Math.round(H / s) }, scale: s / n, name: cell.name };
    known.set(n, small);
    return small;
  }

  /** Learns the labels of these groups; loads nothing. */
  learn(groups: GroupConfig[]): void {
    for (const g of groups) {
      const { w, h } = assetCellSize(g);
      (g.images ?? []).forEach((image: ImageConfig, i) => {
        const src = assetImageSrc(g, image), unit = Math.round(1 / this.scale);
        let sheet = this.sheets.get(src);
        if (!sheet) {
          const reduced = this.art && image.reduced?.includes(unit) ? unit : undefined, full = `${this.origin}/${assetSrcPath(src)}`;
          this.sheets.set(src, sheet = { url: reduced ? `${this.origin}/${reducedSrcPath(src, reduced)}` : full, full, reduced, state: "known", mb: 0, wanted: new Set(), ahead: new Set() });
          if (reduced) this.lean = true;
        }
        const cells = new Map<string, { col: number; row: number }>();
        let frames = 1;
        for (const c of assetImageCells(g.imgType, image, i)) {
          cells.set(c.frame === undefined ? c.dir : `${c.dir}_${c.frame}`, c);
          if (!c.frame) cells.set(c.dir, c);
          frames = Math.max(frames, (c.frame ?? 0) + 1);
          sheet.mb = Math.max(sheet.mb, (c.col + 1) * w * (c.row + 1) * h * 4 / 1e6 / (sheet.reduced ?? 1) ** 2);
        }
        this.labels.set(image.label, { sheet, shape: shapeOf(g, image), cells, frames, anim: image.anim, whole: image.whole });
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

  /** The names brought ahead (`bringAll`), until `release`. */
  private held = new Set<string>();
  /** Bumped by a release: what was being brought is given up. */
  private era = 0;

  /**
   * Fetches the files of these whole names, then cuts them all, one sheet after the other: opened in their turn, cut
   * between pictures, and no further than the cells may weigh. Too many of reduced sheets (AHEAD): these are only opened,
   * a cell of theirs is cut in no time. `tell`: how far; a sheet that fails counts as done.
   */
  async bringAll(names: readonly string[], tell: (done: number, total: number) => void): Promise<void> {
    const era = this.era, mine = new Map<Sheet, string[]>(), cuts = !this.lean || names.length <= AHEAD;
    for (const name of names) {
      const sheet = this.read(name).l?.sheet;
      if (!sheet) continue;
      this.held.add(name);
      if (!this.cells.has(name)) mine.has(sheet) ? mine.get(sheet)!.push(name) : mine.set(sheet, [name]);
    }
    const total = mine.size * 2, files = [...mine.keys()];
    let done = 0;
    const step = () => era === this.era && tell(++done, total);
    if (!total) return tell(0, 0);
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let sheet; era === this.era && (sheet = files.shift());) {
        await this.fetch(sheet).catch(() => {}); // told when it is opened
        step();
      }
    }));
    for (const [sheet, list] of mine) {
      if (era !== this.era) return;
      if (this.cellBytes < MAX_CELLS_MB * 1e6) {
        if (cuts || !sheet.reduced) for (const name of list) if (!this.cells.has(name)) sheet.ahead.add(name);
        sheet.state === "ready" ? void this.settle(sheet) : this.load(sheet);
        while (sheet.state === "waiting" || sheet.state === "loading" || sheet.busy) await new Promise((r) => setTimeout(r, SLICE));
        // released meanwhile: not left open
        if (era !== this.era && !sheet.wanted.size) this.shut(sheet), sheet.file = undefined;
      }
      step();
    }
  }

  /** Lets go of what was brought ahead: its cells, its open sheets and its files; `shown` (on the screen) stays. */
  release(shown: ReadonlySet<string>): void {
    this.era++;
    const sheets = new Set<Sheet>(), still = new Set<string>();
    for (const name of this.held) {
      const sheet = this.read(name).l!.sheet, cell = this.cells.get(name);
      sheets.add(sheet);
      if (shown.has(name)) {
        still.add(name);
        continue;
      }
      sheet.wanted.delete(name);
      if (!cell) continue;
      this.cells.delete(name);
      this.cellBytes -= room(cell);
      if (!cell.shared) (cell.image as Partial<ImageBitmap>).close?.();
    }
    this.held = still;
    for (const sheet of sheets) {
      sheet.ahead.clear();
      if (sheet.busy || sheet.state === "loading" || sheet.wanted.size) continue;
      if (sheet.state === "waiting") this.waiting.splice(this.waiting.indexOf(sheet), 1), sheet.state = "known";
      this.shut(sheet);
      sheet.file = undefined;
    }
  }

  private shut(s: Sheet): void {
    if (s.state !== "ready") return;
    this.bytes -= heldBy(s);
    // cells may still be drawn from it: it goes with the last of them
    const { bitmap } = s;
    if (bitmap && !(s.reduced && [...this.cells.values()].some((c) => c.image === bitmap))) bitmap.close();
    s.bitmap = undefined;
    for (const p of s.strips?.parts ?? []) p.close();
    s.strips = undefined;
    s.state = "known";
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
    if (name.startsWith(OUTPOST_SHEET)) return this.drawOutpost(name);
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

  private drawn = 0;
  /** Another worker draws the tiles of the outposts (its answer: `outpostDrawn`): the first of one takes 200 ms. Without it they are drawn here. */
  askOutpost: ((name: string) => void) | null = null;
  private outposts = new Set<string>();
  private toldAt = 0;

  /** The cell of a whole name is there: nothing is asked. */
  there(name: string): boolean {
    return this.cells.has(name);
  }

  /** The other worker drew it; null: there is no such tile, it is not asked again. */
  outpostDrawn(name: string, made: OutpostCell | null): void {
    if (!made) return;
    this.outposts.delete(name);
    this.keepOutpost(name, made);
    // some at a time: the land is painted again for them
    const now = performance.now();
    if (this.outposts.size && now - this.toldAt < TOLD) return;
    this.toldAt = now;
    this.on.loaded();
  }

  /** A tile of an outpost has no sheet: it is drawn here, a few between two pictures; null: in a next one. */
  private drawOutpost(name: string): Cell | null {
    if (this.askOutpost) {
      if (!this.outposts.has(name)) this.outposts.add(name), this.askOutpost(name);
      return null;
    }
    if (this.drawn > DRAW_SLICE) return null;
    if (!this.drawn) {
      setTimeout(() => {
        const left = this.drawn > DRAW_SLICE;
        this.drawn = 0;
        if (left) this.on.loaded();
      });
    }
    const start = performance.now(), made = outpostCell(name);
    if (!made) return null;
    const kept = this.keepOutpost(name, made);
    this.drawn += Math.max(0.1, performance.now() - start);
    return kept;
  }

  private keepOutpost(name: string, made: OutpostCell): Cell {
    const { raster: { width, height, data }, centre } = made, canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d", { willReadFrequently: true })!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
    const kept: Kept = {
      image: this.scale < 1 ? this.shrink(canvas) : canvas.transferToImageBitmap(),
      sx: 0,
      sy: 0,
      shape: { cw: width, ch: height, centre },
      box: { x0: 0, y0: 0, x1: width, y1: height },
      scale: this.scale < 1 ? this.scale : undefined,
      turn: this.turn,
      town: true,
    };
    this.cells.set(name, kept);
    this.cellBytes += room(kept);
    return kept;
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
    const kept: Kept = { ...cell, name, turn: this.turn, town: sheet.ahead.delete(name) };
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
    // lighter pictures: what stays open weighs as much less, or the full sheets would be most of the memory
    const most = MAX_MB * 1e6 * (this.lean ? 2 : Math.max(0.25, this.scale));
    // the bench keeps the size of the last cell cut
    if (this.scale < 1) this.bench.width = this.bench.height = 1;
    if (this.bytes <= most) return;
    for (const s of [...this.sheets.values()].filter((s) => s.state === "ready" && !s.busy).sort((a, b) => heldBy(b) - heldBy(a))) {
      this.shut(s);
      if (this.bytes <= most) return;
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
      const { mb } = sheet;
      this.opening++;
      this.openingMB += mb;
      sheet.state = "loading";
      this.open(sheet).catch((e) => {
        sheet.state = "failed";
        log.error(`Sheet not loaded: ${sheet.url}`, e);
      }).finally(() => {
        this.opening--;
        this.openingMB -= mb;
        this.openNext();
      });
    }
  }

  private async open(sheet: Sheet): Promise<void> {
    if (!(sheet.reduced && await this.reducedOf(sheet))) {
      const file = await this.fetch(sheet), size = await pngSize(file);
      // a tall picture on a phone, or one the browser does not open whole, is read in strips
      const whole = !needsStrips(size, PHONE) && (await this.wholeOf(sheet, file, size));
      if (!whole) await this.stripsOf(sheet, file, size);
    }
    this.bytes += heldBy(sheet);
    sheet.state = "ready";
    await this.settle(sheet);
    this.on.loaded();
  }

  /** The sheet made smaller, with the alpha map of the full one in its file; false: not there, the full one from now on. */
  private async reducedOf(sheet: Sheet): Promise<boolean> {
    try {
      const file = await this.fetch(sheet), solid = await solidIn(file);
      sheet.bitmap = await createImageBitmap(file);
      sheet.solid = solid;
      return true;
    } catch (e) {
      log.error(`Reduced sheet not loaded: ${sheet.url}`, e);
      sheet.mb *= sheet.reduced! ** 2;
      sheet.url = sheet.full, sheet.reduced = sheet.file = undefined;
      return false;
    }
  }

  /** The whole picture as one bitmap; false when the browser does not open it so, or it is not the size of its header. */
  private async wholeOf(sheet: Sheet, file: Blob, size: { width: number; height: number } | null): Promise<boolean> {
    // before the sheet itself: never two of its size at a time
    if (size && !sheet.solid) sheet.solid = await solidOf(file, size);
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      return false;
    }
    if (size && (bitmap.width !== size.width || bitmap.height !== size.height)) {
      bitmap.close();
      return false;
    }
    sheet.solid ??= await solidOf(file, bitmap);
    sheet.bitmap = bitmap;
    return true;
  }

  /** The picture read in strips of rows: each one a bitmap, and the solid map made from the same rows. */
  private async stripsOf(sheet: Sheet, file: Blob, size: { width: number; height: number } | null): Promise<void> {
    if (!size) throw new Error("not a PNG");
    const w = Math.ceil(size.width / STEP), h = Math.ceil(size.height / STEP);
    const sum = new Uint32Array(w * h), count = new Uint32Array(w * h), parts: ImageBitmap[] = [];
    try {
      await decodePngStrips(file, STRIP_ROWS, async (top, height, rgba, width) => {
        for (let y = 0; y < height; y++) {
          const row = Math.floor((top + y) / STEP) * w;
          for (let x = 0; x < width; x++) {
            const cell = row + Math.floor(x / STEP);
            sum[cell] += rgba[(y * width + x) * 4 + 3];
            count[cell]++;
          }
        }
        parts.push(await createImageBitmap(new ImageData(rgba, width, height)));
      });
    } catch (e) {
      for (const p of parts) p.close();
      throw e;
    }
    sheet.solid = { w, alpha: Uint8Array.from(sum, (s, i) => Math.round(s / count[i])) };
    sheet.strips = { rows: STRIP_ROWS, parts };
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
    const { cw, ch } = l.shape, sx = col * cw, sy = row * ch, n = l.sheet.reduced;
    const unit = this.scale < 1 ? Math.round(1 / this.scale) : 1;
    const { alphas, cols, held, iw, ih, dx, dy, w, h, box } = cutBox(l.shape, l.sheet.solid!, col, row, unit, this.art);
    // a reduced sheet holds the cell ready: it is drawn from there. A canvas for each cell stopped a phone for a second
    let taken: OffscreenCanvas | null = null;
    if (n) {
      const at = reducedCell(l.shape, n), x = col * at.w + Math.ceil(box.x0 / n), y = row * at.h + Math.ceil(box.y0 / n);
      if (!filter) return { image: l.sheet.bitmap!, sx: x * n - box.x0, sy: y * n - box.y0, shape: l.shape, box, outline: outlineOf(l.shape, STEP, cols, alphas), scale: this.scale, shared: true };
      taken = new OffscreenCanvas(w / n, h / n);
      taken.getContext("2d", { willReadFrequently: true })!.drawImage(l.sheet.bitmap!, x, y, w / n, h / n, 0, 0, w / n, h / n);
    }
    const cell: Cell & { outline: CellOutline } = {
      image: taken ?? this.copy(l.sheet, sx + held.x0, sy + held.y0, iw, ih, w, h, dx, dy),
      sx: -box.x0,
      sy: -box.y0,
      shape: l.shape,
      box,
      outline: outlineOf(l.shape, STEP, cols, alphas),
    };
    if (this.scale < 1) cell.scale = this.scale;
    if (filter && taken) {
      // the tint on the small cell itself: a few hundred px
      cell.image = colorVariation(taken, canvasFilterStrToValue(filter)) ?? taken;
    } else if (filter) {
      const own = new OffscreenCanvas(w, h);
      this.drawRect(l.sheet, own.getContext("2d", { willReadFrequently: true })!, sx + held.x0, sy + held.y0, iw, ih, dx, dy);
      const changed = colorVariation(own, canvasFilterStrToValue(filter));
      if (changed) cell.image = this.scale < 1 ? this.shrink(changed as OffscreenCanvas) : changed;
    }
    return cell;
  }

  /** The px (x, y, w, h) of the sheet as a picture of (width, height) sheet px, at the size of the cells. */
  private copy(sheet: Sheet, x: number, y: number, w: number, h: number, width: number, height: number, dx: number, dy: number): ImageBitmap {
    this.bench.width = width;
    this.bench.height = height;
    this.drawRect(sheet, this.bench2d, x, y, w, h, dx, dy);
    return this.scale < 1 ? this.shrink(this.bench) : this.bench.transferToImageBitmap();
  }

  /** From the whole copy at once (strip by strip would leave seams): averaged, or reduced for pixel art. */
  private shrink(from: OffscreenCanvas): ImageBitmap {
    const small = this.small ??= new OffscreenCanvas(1, 1);
    small.width = Math.round(from.width * this.scale);
    small.height = Math.round(from.height * this.scale);
    // pixel art in plain memory too: its shape is read again for the shadows, and the card would be waited for
    const ctx = small.getContext("2d", { willReadFrequently: this.art })!;
    if (this.art) {
      const { data } = from.getContext("2d")!.getImageData(0, 0, from.width, from.height);
      const picture = ctx.createImageData(small.width, small.height);
      picture.data.set(reduceCell(data, from.width, from.height, Math.round(1 / this.scale)).data);
      ctx.putImageData(picture, 0, 0);
    } else {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(from, 0, 0, small.width, small.height);
    }
    return small.transferToImageBitmap();
  }

  /** Draws the px (x, y, w, h) of an open sheet into `ctx` at (dx, dy): from its whole picture, or from each strip it crosses. */
  private drawRect(sheet: Sheet, ctx: OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, dx = 0, dy = 0): void {
    if (sheet.bitmap) {
      ctx.drawImage(sheet.bitmap, x, y, w, h, dx, dy, w, h);
      return;
    }
    let top = 0;
    for (const part of sheet.strips!.parts) {
      const rows = rowsOver({ top, height: part.height }, y, h);
      if (rows) ctx.drawImage(part, x, rows[0] - top, w, rows[1] - rows[0], dx, dy + rows[0] - y, w, rows[1] - rows[0]);
      top += part.height;
    }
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
/** The alpha map of the full sheet, kept in the file of a reduced one. */
async function solidIn(file: Blob): Promise<Solid> {
  const chunk = readPngChunk(new Uint8Array(await file.arrayBuffer()), SOLID_CHUNK);
  if (!chunk) throw new Error("no alpha map");
  const w = new DataView(chunk.buffer, chunk.byteOffset).getUint32(0);
  const alpha = new Uint8Array(await new Response(new Blob([chunk.slice(4)]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  return { w, alpha };
}
const weight = (b?: ImageBitmap): number => b ? b.width * b.height * 4 : 0;
/** The bytes of an open sheet: its whole picture, or all its strips. */
const heldBy = (s: Sheet): number => s.bitmap ? weight(s.bitmap) : (s.strips?.parts ?? []).reduce((n, p) => n + weight(p), 0);
const room = ({ box, scale = 1, shared }: Cell): number => shared ? 0 : Math.round((box.x1 - box.x0) * scale) * Math.round((box.y1 - box.y0) * scale) * 4;

/** The size of a picture, from the first bytes of its file; null: not a PNG. */
export async function pngSize(file: Blob): Promise<{ width: number; height: number } | null> {
  const head = new DataView(await file.slice(0, 24).arrayBuffer());
  return head.byteLength === 24 && head.getUint32(0) === 0x89504e47 ? { width: head.getUint32(16), height: head.getUint32(20) } : null;
}
