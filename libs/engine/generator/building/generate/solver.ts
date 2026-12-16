/**
 * Constraint solver: places a face and propagates it to the neighbors.
 * Every change is logged in a journal; a contradiction replays it backwards.
 */
import type { BitSet } from "./bitset.ts";
import { type Cell, type Grid, singleton } from "./grid.ts";
import type { Tileset } from "./tileset.ts";

/** Cap on cells re-evaluated per placement. Reaching it counts as success. */
export const MAX_PROPAGATION = 200;

export class Solver {
  /**
   * Close phases bound growth: null = free growth (grow phases); otherwise
   * cells may be created at most `ringLimit` rings beyond the grid the phase
   * started with. A cell on the last ring needs a null edge toward every
   * missing neighbor. The grid stays finite, so a close phase always ends.
   */
  ringLimit: number | null = null;

  /** Cells created by the current placement, removed if it is rolled back. */
  private created: Cell[] = [];

  /** May `cell` have a non-null edge toward a missing neighbor? */
  private canGrowFrom(cell: Cell): boolean {
    return this.ringLimit === null || (cell.ring ?? 0) < this.ringLimit;
  }

  constructor(private readonly tileset: Tileset, private readonly grid: Grid) {}

  /** Faces allowed by the current neighbors (the full set, not narrowed by the cell's own). */
  compatible(cell: Cell): BitSet {
    if (cell.configured) return cell.possible;
    const { tileset, grid } = this;
    const result = tileset.all.clone();
    for (let side = 0; side < 4; side++) {
      const n = grid.neighbor(cell, side);
      if (!n) {
        if (!this.canGrowFrom(cell) && !this.grid.wasRemoved(...this.grid.neighborPos(cell, side))) {
          result.and(tileset.nullOn[side]);
        }
        continue;
      }
      const allowed = new BitSetAccumulator(tileset, side);
      for (const g of n.possible) allowed.add(g);
      result.and(allowed.bits);
    }
    return result;
  }

  /**
   * Places `faceId` on `cell` and propagates. Returns the cells whose
   * possibilities changed (the placed cell first), or null after a rollback.
   */
  place(cell: Cell, faceId: number): Cell[] | null {
    const journal = new Map<Cell, BitSet>();
    this.created = [];
    const set = (c: Cell, bits: BitSet) => {
      if (!journal.has(c)) journal.set(c, c.possible);
      c.possible = bits;
    };

    set(cell, singleton(this.tileset, faceId));
    cell.configured = true;

    const queue = this.activeNeighbors(cell);
    const queued = new Set(queue);
    let cur = queue.shift();
    if (cur) queued.delete(cur);

    let valid = true;
    let steps = 0;
    while (cur && steps++ < MAX_PROPAGATION) {
      const next = this.compatible(cur);
      if (next.isEmpty()) {
        valid = false;
        break;
      }
      if (!next.equals(cur.possible)) {
        set(cur, next);
        for (const n of this.activeNeighbors(cur)) {
          if (!queued.has(n)) {
            queue.push(n);
            queued.add(n);
          }
        }
      }
      cur = queue.shift();
      if (cur) queued.delete(cur);
    }

    if (!valid) {
      for (const [c, previous] of journal) {
        c.possible = previous;
        c.configured = false;
      }
      // Cells created by this placement go too: left behind, they would sit
      // between null edges that need no tile and end up unresolved.
      for (const c of this.created) this.grid.remove(c);
      return null;
    }
    return [...journal.keys()];
  }

  /**
   * Recomputes the options of `cells` (unconfigured) from their neighbors and
   * propagates, creating needed neighbors like a placement does. Used after a
   * repair opened a hole. Returns the cells that changed.
   */
  refresh(cells: Iterable<Cell>): Cell[] {
    this.created = [];
    const queue = [...cells].filter((c) => !c.configured);
    // The given cells propagate once whatever happens; the others on change only.
    const pending = new Set(queue);
    const queued = new Set(queue);
    const changed = new Set<Cell>();
    let steps = 0;
    for (let cur = queue.shift(); cur && steps++ < MAX_PROPAGATION * 10; cur = queue.shift()) {
      queued.delete(cur);
      const next = this.compatible(cur);
      const first = pending.delete(cur);
      if (!first && next.equals(cur.possible)) continue;
      if (!next.equals(cur.possible)) changed.add(cur);
      cur.possible = next;
      // An empty cell is left as is: the close phase meets it and repairs again.
      if (next.isEmpty()) continue;
      for (const n of this.activeNeighbors(cur)) {
        if (!queued.has(n)) {
          queue.push(n);
          queued.add(n);
        }
      }
    }
    this.created.forEach((c) => changed.add(c));
    return [...changed];
  }

  /**
   * Unconfigured neighbors to re-check after `cell` changed: every existing
   * one (its options depend on `cell` even where `cell` may be null), and,
   * behind sides where no possible face has a null edge, missing ones are
   * created when the ring limit allows it.
   */
  private activeNeighbors(cell: Cell): Cell[] {
    const out: Cell[] = [];
    for (let side = 0; side < 4; side++) {
      let n = this.grid.neighbor(cell, side);
      // A side that may still be null needs no neighbor: don't create one.
      const mayBeNull = cell.possible.intersects(this.tileset.nullOn[side]);
      const pos = this.grid.neighborPos(cell, side);
      if (!n && !mayBeNull && (this.canGrowFrom(cell) || this.grid.wasRemoved(...pos))) {
        n = this.grid.create(
          ...pos,
          this.ringLimit === null ? undefined : (cell.ring ?? 0) + 1,
        );
        this.created.push(n);
      }
      if (n && !n.configured) out.push(n);
    }
    return out;
  }
}

/** Union of support sets, skipping neighbor faces whose facing edge was already seen. */
class BitSetAccumulator {
  readonly bits: BitSet;
  private readonly seen = new Set<BitSet>();
  private readonly support: BitSet[];

  constructor(tileset: Tileset, side: number) {
    this.support = tileset.support[side];
    this.bits = tileset.all.clone();
    this.bits.words.fill(0);
  }

  add(neighborFace: number): void {
    const s = this.support[neighborFace];
    if (this.seen.has(s)) return;
    this.seen.add(s);
    this.bits.or(s);
  }
}

