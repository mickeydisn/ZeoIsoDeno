/** Cell store of the infinite grid. */
import type { Point } from "../types.ts";
import { BitSet } from "./bitset.ts";
import { cellKey, DIRECTIONS } from "./faces.ts";
import type { TileConf, Tileset } from "./tileset.ts";

export type CellType =
  | ""
  | "Start"
  | "Path_compat"
  | "Open-Forced"
  | "Open-Target"
  | "Open-Select"
  | "Close-Forced"
  | "Close-Select"
  | "Close-Repair";

export interface Cell {
  x: number;
  y: number;
  /** Face ids still possible. Once configured: exactly the placed face. */
  possible: BitSet;
  configured: boolean;
  type: CellType;
  conf: TileConf | null;
  /** User-blocked cell, forced to X X X X. */
  blocked?: boolean;
  /** Placed face had a null edge and was replaced by X X X X. */
  cleaned?: boolean;
  /** Ring of a cell created during a close phase (1 = next to the grid it started with). */
  ring?: number;
}

export class Grid {
  readonly cells = new Map<string, Cell>();

  constructor(
    private readonly tileset: Tileset,
    private readonly isBlocked: (x: number, y: number) => boolean,
    private readonly start: Point,
    /** Face id of X X X X, used for blocked cells. */
    private readonly allXId: number,
  ) {}

  get(x: number, y: number): Cell | undefined {
    return this.cells.get(cellKey(x, y));
  }

  create(x: number, y: number, ring?: number): Cell {
    // A cell removed by a repair comes back with its old ring, not a deeper one.
    const memo = this.removedRing.get(cellKey(x, y));
    if (memo !== undefined) ring = Math.min(ring ?? 0, memo);
    const cell: Cell = {
      x,
      y,
      possible: this.tileset.all.clone(),
      configured: false,
      type: "",
      conf: null,
      ...(ring ? { ring } : {}),
    };
    const isStart = x === this.start.x && y === this.start.y;
    if (this.isBlocked(x, y) && !isStart) {
      cell.possible = singleton(this.tileset, this.allXId);
      cell.configured = true;
      cell.type = "Path_compat";
      cell.blocked = true;
    }
    this.cells.set(cellKey(x, y), cell);
    return cell;
  }

  neighbor(cell: Cell, side: number): Cell | undefined {
    const [dx, dy] = DIRECTIONS[side];
    return this.get(cell.x + dx, cell.y + dy);
  }

  /** Position of the neighbor on `side`. */
  neighborPos(cell: Cell, side: number): [number, number] {
    const [dx, dy] = DIRECTIONS[side];
    return [cell.x + dx, cell.y + dy];
  }

  /** Ring of cells removed by a repair, by key (see create). */
  private readonly removedRing = new Map<string, number>();

  /** Everything a repair may change, to undo a failed one. */
  snapshot(): GridSnapshot {
    return {
      cells: [...this.cells.values()].map((cell) => ({ cell, saved: { ...cell, possible: cell.possible.clone() } })),
      removedRing: new Map(this.removedRing),
    };
  }

  restore(s: GridSnapshot): void {
    this.cells.clear();
    for (const { cell, saved } of s.cells) {
      Object.assign(cell, saved, { possible: saved.possible.clone() });
      if (saved.ring === undefined) delete cell.ring;
      this.cells.set(cellKey(cell.x, cell.y), cell);
    }
    this.removedRing.clear();
    s.removedRing.forEach((v, k) => this.removedRing.set(k, v));
  }

  /** Was a cell at (x, y) removed by a repair? Such a place may be refilled whatever the ring limit. */
  wasRemoved(x: number, y: number): boolean {
    return this.removedRing.has(cellKey(x, y));
  }

  /** Drops a cell. `keepRing`: a cell created later at its place gets its ring back. */
  remove(cell: Cell, keepRing = false): void {
    const key = cellKey(cell.x, cell.y);
    if (keepRing) this.removedRing.set(key, Math.min(cell.ring ?? 0, this.removedRing.get(key) ?? Infinity));
    this.cells.delete(key);
  }

  /** Existing neighbors, sides 0..3. */
  neighbors(cell: Cell): Cell[] {
    const out: Cell[] = [];
    for (let side = 0; side < 4; side++) {
      const n = this.neighbor(cell, side);
      if (n) out.push(n);
    }
    return out;
  }
}

export interface GridSnapshot {
  cells: { cell: Cell; saved: Cell }[];
  removedRing: Map<string, number>;
}

/** A bitset holding only `id`. */
export function singleton(tileset: Tileset, id: number): BitSet {
  return new BitSet(tileset.faces.length).add(id);
}
