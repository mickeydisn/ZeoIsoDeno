/**
 * The sheets of the scene: known by their configs, opened the first time one of their labels is drawn. A sheet is open
 * only while the cells asked of it are cut: one of a house takes 80 MB, nine tenths of it empty, and a town draws from
 * hundreds of them. What stays is each cell drawn, cut to what it holds.
 */
import type { CellOutline } from "@iso-engine/iso/pick.ts";
import { OUTPOST_SHEET, type OutpostCell } from "@iso-engine/generator/voxelBuilding/places/outpostSprite.ts";
import type { SceneDir } from "@iso-game/protocol/scene.ts";
import { type Cell, CellCutter } from "./cellCut.ts";
import { OutpostCells } from "../life/outpostCells.ts";
import { fetchSheet, heldBy, openSheet, PHONE, type Sheet, shutSheet } from "./sheetFile.ts";
import { cellAt, type GroupConfig, type ImageConfig, SheetLabels } from "./sheetLabels.ts";
import { SheetQueue } from "./sheetQueue.ts";

export type { Cell };
export { pngSize } from "./sheetFile.ts";

interface Kept extends Cell {
  /** The side of the view it was last asked in, counted from the start. */
  turn: number;
  /** A picture of the buildings: it can be cut again. */
  town: boolean;
}

/** Megabytes of sheets left open: the small ones (people, plants), asked again and again. */
const MAX_MB = PHONE ? 24 : 48;
/** Megabytes of cells; above, those of the buildings not seen for two turns of the view are let go. */
const MAX_CELLS_MB = PHONE ? 100 : 300;
/** Milliseconds of cutting in a row, between two pictures. */
const SLICE = 4;
/** Cells cut ahead at most from reduced sheets: a late quarter may draw 20 000, few of which it will; more are only opened. */
const AHEAD = 2000;
/** Px of a cell of people or beasts, at most: the vehicles are larger. */
const PERSON = 32_000;

const room = ({ box, scale = 1, shared }: Cell): number => shared ? 0 : Math.round((box.x1 - box.x0) * scale) * Math.round((box.y1 - box.y0) * scale) * 4;

export class SceneSheets {
  private labels: SheetLabels;
  private cutter: CellCutter;
  private outposts = new OutpostCells((name, made) => this.keepOutpost(name, made), () => this.on.loaded());
  private queue = new SheetQueue((sheet) => this.open(sheet));
  private cells = new Map<string, Kept>();
  private missing = new Set<string>();
  /** Of the open sheets, and of the cells. */
  bytes = 0;
  cellBytes = 0;
  private turn = 0;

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
  ) {
    this.labels = new SheetLabels(origin, scale, this.art);
    this.cutter = new CellCutter(scale, this.art);
  }

  /** Pixel art: hard edges, strong colours, one px of a cell for one of the canvas. */
  get art(): boolean {
    return this.scale <= 0.25;
  }

  /** Pixel art seen from far: a kept cell `n` times smaller again, hard edges, its blocks counted from the anchor. Null: not made yet, and `may` it be made now is false. */
  halved(cell: Cell, n: number, may?: true): Cell;
  halved(cell: Cell, n: number, may: boolean): Cell | null;
  halved(cell: Cell, n: number, may = true): Cell | null {
    return this.cutter.halved(cell, n, may);
  }

  /** Learns the labels of these groups; loads nothing. */
  learn(groups: GroupConfig[]): void {
    this.labels.learn(groups);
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
      if (found) fetchSheet(found.sheet).catch(() => {}); // told when it is opened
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
    const era = this.era, mine = new Map<Sheet, string[]>(), cuts = !this.labels.lean || names.length <= AHEAD;
    for (const name of names) {
      const sheet = this.labels.read(name).l?.sheet;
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
        await fetchSheet(sheet).catch(() => {}); // told when it is opened
        step();
      }
    }));
    for (const [sheet, list] of mine) {
      if (era !== this.era) return;
      if (this.cellBytes < MAX_CELLS_MB * 1e6) {
        if (cuts || !sheet.reduced) for (const name of list) if (!this.cells.has(name)) sheet.ahead.add(name);
        sheet.state === "ready" ? void this.settle(sheet) : this.queue.add(sheet);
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
      const sheet = this.labels.read(name).l!.sheet, cell = this.cells.get(name);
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
      this.queue.drop(sheet);
      this.shut(sheet);
      sheet.file = undefined;
    }
  }

  private shut(sheet: Sheet): void {
    this.bytes -= shutSheet(sheet, (bitmap) => [...this.cells.values()].some((c) => c.image === bitmap));
  }

  /** Cuts these whole names (`named`) ahead: a building about to grow shows no hole. */
  bring(names: Iterable<string>): void {
    for (const name of names) {
      const l = !this.cells.has(name) && this.labels.read(name).l;
      if (l) l.sheet.wanted.add(name), l.sheet.state === "ready" ? void this.settle(l.sheet) : this.queue.add(l.sheet);
    }
  }

  /** What stands somewhere in the town, seen or not: opens nothing, but is cut with the rest when its sheet is open. */
  expect(names: Iterable<string>): void {
    const open = new Set<Sheet>();
    for (const name of names) {
      const known = this.cells.get(name), l = !known && this.labels.read(name).l;
      if (known) known.town = true;
      else if (l) l.sheet.ahead.add(name), l.sheet.state === "ready" && open.add(l.sheet);
    }
    for (const sheet of open) this.settle(sheet);
  }

  /** The view turned, or the land is another one: what was expected is not any more. */
  turned(): void {
    this.turn++;
    for (const s of this.labels.sheets.values()) s.ahead.clear();
  }

  get count(): number {
    return [...this.labels.sheets.values()].filter((s) => s.state === "ready").length;
  }

  /** The sheets asked for that are not there yet. */
  get left(): number {
    return this.queue.left;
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
    if (name.startsWith(OUTPOST_SHEET)) return this.outposts.draw(name);
    const { label, l, dir, frame, filter } = this.labels.read(name);
    if (!l) {
      if (!this.missing.has(label)) this.missing.add(label), this.on.missing(label);
      return null;
    }
    if (l.sheet.state === "ready") return this.keep(name);
    l.sheet.wanted.add(name);
    // a step of a walk: the others come next, and those of the other sides for someone who turns at each corner
    if (frame && !filter) for (const at of l.cells.keys()) if (/\d/.test(at) && (l.shape.cw * l.shape.ch <= PERSON || at.startsWith(`${dir}_`))) l.sheet.wanted.add(`${label}_${at}`);
    this.queue.add(l.sheet);
    return null;
  }

  /** Set: another worker draws the tiles of the outposts (its answer: `outpostDrawn`). */
  get askOutpost(): ((name: string) => void) | null {
    return this.outposts.ask;
  }
  set askOutpost(ask: ((name: string) => void) | null) {
    this.outposts.ask = ask;
  }

  /** The cell of a whole name is there: nothing is asked. */
  there(name: string): boolean {
    return this.cells.has(name);
  }

  /** The other worker drew it; null: there is no such tile, it is not asked again. */
  outpostDrawn(name: string, made: OutpostCell | null): void {
    this.outposts.made(name, made);
  }

  private keepOutpost(name: string, made: OutpostCell): Cell {
    return this.store(name, { ...this.cutter.drawn(made), turn: this.turn, town: true });
  }

  private store(name: string, cell: Kept): Cell {
    this.cells.set(name, cell);
    this.cellBytes += room(cell);
    return cell;
  }

  /** Cuts a cell from its open sheet, once. */
  private keep(name: string): Cell {
    const { label, l, dir, frame, filter, still } = this.labels.read(name), { sheet } = l!;
    const at = cellAt(l!, dir, frame);
    const { outline, ...cell } = this.cutter.cut(l!, at.col, at.row, filter);
    if (still) this.on.outline(label, dir, outline);
    return this.store(name, { ...cell, name, turn: this.turn, town: sheet.ahead.delete(name) });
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
    const most = MAX_MB * 1e6 * (this.labels.lean ? 2 : Math.max(0.25, this.scale));
    this.cutter.rest();
    if (this.bytes <= most) return;
    for (const s of [...this.labels.sheets.values()].filter((s) => s.state === "ready" && !s.busy).sort((a, b) => heldBy(b) - heldBy(a))) {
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

  private async open(sheet: Sheet): Promise<void> {
    await openSheet(sheet);
    this.bytes += heldBy(sheet);
    sheet.state = "ready";
    await this.settle(sheet);
    this.on.loaded();
  }
}
