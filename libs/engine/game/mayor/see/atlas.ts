/**
 * The atlas: all that the land holds, explored once and saved with the game (`GameState.atlas`). For each thing,
 * patches (a tile where it stands, how much, what the ore tiles hold), estimated from one tile in `STEP`. It holds the
 * ores no research shows yet; `study` names the research, and the game still refuses a mine before it. Never changed in
 * place: the states share it.
 */
import type { GameState, Point, Rules } from "../../types.ts";
import { STREETS } from "../place/landConfig.ts";
import type { LandReader } from "./atlas_read.ts";

export interface Atlas {
  /** By thing: x, y, tiles, pieces, for each patch in turn. */
  items: Record<string, number[]>;
  /** The research that lets a hidden ore be dug. */
  study: Record<string, string>;
  /** The ways of the long lines already searched, by the tile they start from: x, y in turn; null: none. */
  ways: Record<string, number[] | null>;
}

export interface Patch extends Point {
  tiles: number;
  /** Pieces of ore in it, 0 for plants and water. */
  amount: number;
  /** Tiles from the place asked. */
  d: number;
  /** The research still to be done before it is dug. */
  study?: string;
}

/** Side of the land read at once, one tile in so many; a patch lies in `SPAN` bins of `BIN` tiles at most. */
const CELL = 192, STEP = 4, BIN = 16, SPAN = 3;
/** Squares read about the camp on each side (to 1536 tiles, as far as the world goes), and at one step of the exploration. */
const RING = 8, AT_ONCE = 12;
/** Patches kept about each thing, in each eighth of the horizon, within the streets and past them: the nearest, and the largest. */
const NEAREST = 5, LARGEST = 2;

/** The age from which each thing is dug or paid with. */
export function needed(rules: Rules): Map<string, number> {
  const out = new Map<string, number>(), add = (id: string, age: number) => out.set(id, Math.min(age, out.get(id) ?? age));
  for (const b of rules.builds) {
    if (b.extractor) add(b.extractor.item, b.age);
    for (const c of b.cost ?? []) add(c.id, b.age);
  }
  return out;
}

const dist = (a: Point, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

/** The patches of one square of land, added to `into`. */
function cellPatches(land: LandReader, x0: number, y0: number, into: Record<string, number[]>): void {
  const bins = new Map<string, Map<number, number[]>>(), side = CELL / BIN;
  land.read(x0, y0, CELL, STEP, (item, x, y, amount) => {
    const of = bins.get(item) ?? bins.set(item, new Map()).get(item)!;
    const k = Math.floor((y - y0) / BIN) * side + Math.floor((x - x0) / BIN);
    (of.get(k) ?? of.set(k, []).get(k)!).push(x, y, amount);
  });
  for (const [item, of] of bins) {
    for (const [first, start] of of) {
      if (!of.delete(first)) continue;
      const list = [first], found = [...start], fx = first % side, fy = Math.floor(first / side);
      for (let i = 0; i < list.length; i++) {
        const bx = list[i] % side, by = Math.floor(list[i] / side);
        for (let x = bx - 1; x <= bx + 1; x++) {
          for (let y = by - 1; y <= by + 1; y++) {
            const k = y * side + x, at = x >= 0 && x < side && Math.abs(x - fx) < SPAN && Math.abs(y - fy) < SPAN ? of.get(k) : undefined;
            if (at) of.delete(k), list.push(k), found.push(...at);
          }
        }
      }
      let mx = 0, my = 0, amount = 0;
      const tiles = found.length / 3;
      for (let i = 0; i < found.length; i += 3) mx += found[i] / tiles, my += found[i + 1] / tiles, amount += found[i + 2];
      // a tile that holds it, not the middle of a ring; an ore tile when there is one
      const off = (i: number) => Math.hypot(found[i] - mx, found[i + 1] - my) + (amount && !found[i + 2] ? CELL : 0);
      let best = 0;
      for (let i = 3; i < found.length; i += 3) if (off(i) < off(best)) best = i;
      (into[item] ??= []).push(found[best], found[best + 1], tiles * STEP * STEP, Math.round(amount * STEP * STEP));
    }
  }
}

/** By eighth of the horizon, the nearest and the largest of a thing, near and far. */
function pruned(list: number[], at: Point): number[] {
  const parts: number[][] = Array.from({ length: 16 }, () => []), d = (i: number) => dist(at, list[i], list[i + 1]);
  for (let i = 0; i < list.length; i += 4) parts[Math.floor((Math.atan2(list[i + 1] - at.y, list[i] - at.x) / Math.PI + 1) * 4) % 8 + (d(i) > STREETS ? 8 : 0)].push(i);
  return parts.flatMap((of) => {
    of.sort((a, b) => d(a) - d(b));
    const rest = of.slice(NEAREST).sort((a, b) => list[b + 3] - list[a + 3] || list[b + 2] - list[a + 2]);
    return [...of.slice(0, NEAREST), ...rest.slice(0, LARGEST)].flatMap((i) => list.slice(i, i + 4));
  });
}

/** Explores about `at`, a few squares of land at each step of the generator. */
export function* explore(rules: Rules, land: LandReader, at: Point): Generator<void, Atlas> {
  const x = Math.round(at.x), y = Math.round(at.y), items: Record<string, number[]> = {};
  let read = 0;
  for (let i = -RING; i < RING; i++) {
    for (let j = -RING; j < RING; j++) {
      cellPatches(land, x + i * CELL, y + j * CELL, items);
      if (++read % AT_ONCE === 0) yield;
    }
  }
  for (const id of Object.keys(items)) items[id] = pruned(items[id], { x, y });
  const study: Record<string, string> = {};
  for (const u of rules.unlocks) for (const id of u.effects.ores ?? []) study[id] = u.id;
  return { items, study, ways: {} };
}

const locked = (s: GameState, item: string): string | undefined => {
  const id = s.atlas?.study[item];
  return id && !s.unlocks.includes(id) ? id : undefined;
};

/** The patches of a thing, the nearest of `from` first; none before the land is explored. */
export function patches(s: GameState, item: string, from: Point): Patch[] {
  const list = s.atlas?.items[item] ?? [], study = locked(s, item), out: Patch[] = [];
  for (let i = 0; i < list.length; i += 4) {
    const [x, y, tiles, amount] = list.slice(i, i + 4);
    out.push({ x, y, tiles, amount, d: dist(from, x, y), ...(study ? { study } : {}) });
  }
  return out.sort((a, b) => a.d - b.d);
}

export const nearest = (s: GameState, item: string, from: Point): Patch | undefined => patches(s, item, from)[0];

export interface Lack {
  item: string;
  age: number;
  /** Tiles to the nearest; null: none on the land explored. */
  d: number | null;
  study?: string;
}

/** What the ages will ask of the land and has no patch within `near` tiles of the camp, the soonest first. */
export function lacking(rules: Rules, s: GameState, land: ReadonlySet<string>, camp: Point, near: number): Lack[] {
  return [...needed(rules)].filter(([id]) => land.has(id)).flatMap(([item, age]): Lack[] => {
    const at = nearest(s, item, camp), study = locked(s, item);
    return at && at.d <= near ? [] : [{ item, age, d: at ? Math.round(at.d) : null, ...(study ? { study } : {}) }];
  }).sort((a, b) => a.age - b.age);
}

/** A patch found empty. */
export function without(atlas: Atlas, item: string, at: Point): Atlas {
  const list = atlas.items[item] ?? [], kept: number[] = [];
  for (let i = 0; i < list.length; i += 4) if (list[i] !== at.x || list[i + 1] !== at.y) kept.push(...list.slice(i, i + 4));
  return { ...atlas, items: { ...atlas.items, [item]: kept } };
}

/** The atlas of a save, dropped when it is not one: it is explored again. */
export function savedAtlas(v: unknown): { atlas?: Atlas } {
  const a = v as Atlas | undefined, numbers = (l: unknown, by: number) => Array.isArray(l) && l.length % by === 0 && l.every((n) => Number.isFinite(n));
  const ok = !!a && !!a.items && Object.values(a.items).every((l) => numbers(l, 4)) && !!a.study && Object.values(a.study).every((u) => typeof u === "string") &&
    !!a.ways && Object.values(a.ways).every((l) => l === null || numbers(l, 2));
  return ok ? { atlas: a } : {};
}
