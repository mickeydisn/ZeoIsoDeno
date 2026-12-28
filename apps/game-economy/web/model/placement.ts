/**
 * Placement of the production in the cities (pure). Each item's demand is made where there is room: a raw item in its
 * biome city first, a transformed one in a city that already makes one of its inputs, then the least loaded city.
 * A city takes at most `limit` persons (continuous loads); when every city is full, a city more is opened (en plus).
 */
import type { Maker } from "./proposal.ts";

/** What one city makes of one item: pieces a minute, and the buildings (persons, as fractions) it takes. */
export interface Cell {
  prod: number;
  load: number;
}

/** More cities than this is a runaway demand. */
export const MAX_CITIES = 200;

export const cellKey = (c: number, item: string) => `${c}|${item}`;

/** Makers after their inputs: the order in which the items are placed. */
export function orderItems(items: string[], makerOf: (i: string) => Maker | null): string[] {
  const out: string[] = [];
  const done = new Set<string>();
  const visit = (i: string, stack: Set<string>) => {
    if (done.has(i) || stack.has(i)) return;
    stack.add(i);
    for (const x of makerOf(i)?.ins ?? []) visit(x.id, stack);
    stack.delete(i);
    done.add(i);
    out.push(i);
  };
  for (const i of items) visit(i, new Set());
  return out;
}

export interface PlaceInput {
  order: string[];
  demand: Map<string, number>;
  makerOf: (i: string) => Maker | null;
  rawCity: (i: string) => number;
  /** Speed of an item's maker in a city (network bonus x quarter bonus of the last pass). */
  speed: (c: number, item: string) => number;
  /** The city where each item was made last pass: kept first when it still has room (stability). */
  prev: Map<string, number>;
  openCities: number;
  /** Persons a city takes at most. */
  limit: number;
  /** Persons the school takes in the first city. */
  schoolLoad: number;
}

export interface Placement {
  cells: Map<string, Cell>;
  /** Continuous persons of each city (the loads, school included). */
  loadSum: number[];
  diverged: boolean;
}

export function placeItems(inp: PlaceInput): Placement {
  const loadSum: number[] = Array.from({ length: inp.openCities }, () => 0);
  loadSum[0] = inp.schoolLoad;
  const cells = new Map<string, Cell>();
  const hold = new Map<string, Set<number>>();
  let diverged = false;

  const addCell = (c: number, item: string, prod: number, load: number) => {
    const k = cellKey(c, item);
    const cell = cells.get(k) ?? { prod: 0, load: 0 };
    cell.prod += prod;
    cell.load += load;
    cells.set(k, cell);
    if (!hold.has(item)) hold.set(item, new Set());
    hold.get(item)!.add(c);
  };

  for (const j of inp.order) {
    const D = inp.demand.get(j) ?? 0;
    const mk = inp.makerOf(j);
    if (!mk || D <= 1e-12) continue;
    if (!mk.job) {
      // a nursery takes no person: it stands where its seed is made
      const seed = mk.ins[0]?.id;
      const c = seed && hold.get(seed)?.size ? [...hold.get(seed)!][0] : inp.rawCity(j);
      addCell(c, j, D, 0);
      continue;
    }
    const holders = new Set<number>();
    for (const i of mk.ins) for (const c of hold.get(i.id) ?? []) holders.add(c);
    const rawHome = mk.ins.length === 0 ? inp.rawCity(j) : -1;
    const pref = inp.prev.get(j) ?? -1;
    const rank = (c: number) => (c === pref || c === rawHome ? -2 : holders.has(c) ? -1 : 0);
    const takeIn = (c: number, R: number): number => {
      const s = inp.speed(c, j);
      const room = inp.limit - loadSum[c];
      if (room <= 0) return 0;
      const per = mk.rate * s;
      const t = Math.min(R, room * per);
      addCell(c, j, t, t / per);
      loadSum[c] += t / per;
      return t;
    };
    let R = D;
    const order = Array.from({ length: loadSum.length }, (_, c) => c).sort((a, b) => rank(a) - rank(b) || loadSum[a] - loadSum[b]);
    for (const c of order) {
      if (R <= 1e-12) break;
      R -= takeIn(c, R);
    }
    while (R > 1e-12) {
      if (!(inp.limit > 0) || loadSum.length >= MAX_CITIES) {
        diverged = true;
        break;
      }
      loadSum.push(0);
      R -= takeIn(loadSum.length - 1, R);
    }
    if (diverged) break;
  }
  return { cells, loadSum, diverged };
}
