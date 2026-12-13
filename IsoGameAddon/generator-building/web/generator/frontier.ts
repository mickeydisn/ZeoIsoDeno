/**
 * Frontier: unconfigured cells next to placed ones, in discovery order.
 *
 * Queries use binary heaps with lazy invalidation: every change to a cell
 * bumps its stamp and pushes fresh entries; stale entries are dropped when
 * they reach the top. Ties always go to the oldest cell (discovery index).
 */
import type { Cell } from "./grid.ts";

/** Sort key, compared element by element, smaller first. null = excluded. */
export type Rank = (cell: Cell) => number[] | null;

interface Entry {
  key: number[];
  cell: Cell;
  stamp: number;
}

export class Frontier {
  /** Active cells -> discovery index. Map order = discovery order. */
  private readonly active = new Map<Cell, number>();
  private readonly seen = new Set<Cell>();
  private readonly stamps = new Map<Cell, number>();
  private nextIndex = 0;

  private readonly forced = new Heap();
  private readonly rankings = new Map<string, { rank: Rank; heap: Heap }>();

  /** Adds a cell (once). Configured cells are ignored. */
  add(cell: Cell): void {
    if (this.seen.has(cell) || cell.configured) return;
    this.seen.add(cell);
    this.active.set(cell, this.nextIndex++);
    this.stamps.set(cell, 0);
    this.enqueue(cell);
  }

  /** Cell was placed: it leaves the frontier. */
  remove(cell: Cell): void {
    this.active.delete(cell);
  }

  /** Cells whose possibilities or neighborhood changed. */
  markDirty(cells: Iterable<Cell>): void {
    for (const c of cells) {
      if (!this.active.has(c)) continue;
      this.stamps.set(c, this.stamps.get(c)! + 1);
      this.enqueue(c);
    }
  }

  /** Membership and order, to undo a failed repair (see restore). */
  snapshot(): FrontierSnapshot {
    return { active: new Map(this.active), seen: new Set(this.seen), nextIndex: this.nextIndex };
  }

  /** Back to a snapshot: entries pushed since then go stale, every cell is queued again. */
  restore(s: FrontierSnapshot): void {
    this.active.clear();
    s.active.forEach((i, c) => this.active.set(c, i));
    this.seen.clear();
    s.seen.forEach((c) => this.seen.add(c));
    this.nextIndex = s.nextIndex;
    for (const c of this.active.keys()) {
      this.stamps.set(c, (this.stamps.get(c) ?? 0) + 1);
      this.enqueue(c);
    }
  }

  /** Registers (or rebuilds) a named ranking over the current cells. */
  useRanking(name: string, rank: Rank): void {
    const heap = new Heap();
    this.rankings.set(name, { rank, heap });
    for (const c of this.active.keys()) this.pushRanked(heap, rank, c);
  }

  /** Best cell of a ranking (ties: oldest), optionally the best one accepted by `accept`. */
  best(name: string, accept?: (cell: Cell) => boolean): Cell | undefined {
    return this.firstAccepted(this.rankings.get(name)!.heap, accept);
  }

  /** Oldest cell with a single possible face. */
  firstForced(accept?: (cell: Cell) => boolean): Cell | undefined {
    return this.firstAccepted(this.forced, accept);
  }

  oldest(accept?: (cell: Cell) => boolean): Cell | undefined {
    for (const c of this.active.keys()) if (!accept || accept(c)) return c;
  }

  get size(): number {
    return this.active.size;
  }

  // ---------- internals ----------

  private firstAccepted(heap: Heap, accept?: (cell: Cell) => boolean): Cell | undefined {
    if (!accept) return this.top(heap)?.cell;
    const stash: Entry[] = [];
    let found: Cell | undefined;
    for (let e = this.top(heap); e; e = this.top(heap)) {
      if (accept(e.cell)) {
        found = e.cell;
        break;
      }
      stash.push(heap.pop()!);
    }
    stash.forEach((e) => heap.push(e));
    return found;
  }

  private enqueue(cell: Cell): void {
    if (cell.possible.count() === 1) {
      this.forced.push({ key: [this.active.get(cell)!], cell, stamp: this.stamps.get(cell)! });
    }
    for (const { rank, heap } of this.rankings.values()) this.pushRanked(heap, rank, cell);
  }

  private pushRanked(heap: Heap, rank: Rank, cell: Cell): void {
    const key = rank(cell);
    if (key) {
      heap.push({ key: [...key, this.active.get(cell)!], cell, stamp: this.stamps.get(cell)! });
    }
  }

  /** Top entry still describing an active, unchanged cell. */
  private top(heap: Heap): Entry | undefined {
    for (let e = heap.peek(); e; e = heap.peek()) {
      if (this.active.has(e.cell) && this.stamps.get(e.cell) === e.stamp) return e;
      heap.pop();
    }
  }
}

export interface FrontierSnapshot {
  active: Map<Cell, number>;
  seen: Set<Cell>;
  nextIndex: number;
}

export function compareKeys(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

/** Binary min-heap of entries by key. */
class Heap {
  private readonly items: Entry[] = [];

  peek(): Entry | undefined {
    return this.items[0];
  }

  push(e: Entry): void {
    const a = this.items;
    a.push(e);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (compareKeys(a[i].key, a[p].key) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }

  pop(): Entry | undefined {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length && last) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && compareKeys(a[l].key, a[m].key) < 0) m = l;
        if (r < a.length && compareKeys(a[r].key, a[m].key) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}
