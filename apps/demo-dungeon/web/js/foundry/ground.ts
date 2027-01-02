/**
 * The ground under the tracks of « La Fonderie »: neighbours, ways, and why a piece may not stand somewhere. Pure.
 * Used by track.ts (which hands on its helpers), route.ts and plant.ts.
 */
import type { Grid } from "../walk.ts";
import { ANY, CLEAR, type Dir, fallFor, HIGH, type Piece, type Plant, REACH, type Section, spanOf } from "./types.ts";

export const DIRS: readonly Dir[] = [0, 1, 2, 3];
export const stepOf = (grid: Grid, cell: number, d: Dir): number => {
  const x = cell % grid.w + [1, 0, -1, 0][d], y = Math.floor(cell / grid.w) + [0, 1, 0, -1][d];
  return x < 0 || y < 0 || x >= grid.w || y >= grid.h ? -1 : y * grid.w + x;
};
export const back = (d: Dir): Dir => ((d + 2) % 4) as Dir;
export const turned = (d: Dir, turn: number): Dir => ((d + turn + 4) % 4) as Dir;
/** The way from one tile toward another in the same row or column (beside it, or at the end of a jump). */
export const dirOf = (grid: Grid, a: number, b: number): Dir => {
  const dx = b % grid.w - a % grid.w, dy = Math.floor(b / grid.w) - Math.floor(a / grid.w);
  return dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3;
};
export const farOf = (grid: Grid, a: number, b: number): number => Math.abs(a % grid.w - b % grid.w) + Math.abs(Math.floor(a / grid.w) - Math.floor(b / grid.w));
export const groundOf = (p: Plant, cell: number): number => p.grid.level[cell];
/** Whether the tile is not past the fence. */
export const inYard = (p: Plant, i: number): boolean => !p.yard || p.yard.has(i);
export const openCell = (p: Plant, i: number): boolean => i >= 0 && p.grid.level[i] >= 0 && !p.house.has(i) && inYard(p, i);

/** Whether the way in or out is there for the player: those of the orders to come are only kept free. */
export const shown = (p: Plant, port: number): boolean => {
  const q = p.ports[port];
  return !!q && (q.order < 0 || p.orders.some((o) => o.n === q.order && o.state !== "shut"));
};
/** Whether a way in takes a thing of this name. "@" alone: emptied wraps, of any kind. */
export const takes = (p: Plant, port: number, item: string): boolean => {
  const { wants: w, open } = p.ports[port];
  if (item === ANY) return open || !!w;
  if (open) return !item.startsWith("@");
  return !!w && (w === "any" ? item.startsWith("@") : w.item === item);
};
/** By tile, the heights of the pieces that stand there. */
export type Taken = Map<number, number[]>;
/** The tiles a piece going the way `d` stands on, each with the lowest and the highest level it takes there; cell -1: off the map. */
export function spread(grid: Grid, q: Piece, d: Dir): [cell: number, low: number, high: number][] {
  const n = spanOf(q.make), fall = fallFor(q), up = REACH[q.make] ?? 0, out: [number, number, number][] = [];
  for (let i = 0, cell = q.cell; i < (q.make === "jump" ? 1 : n); i++, cell = cell < 0 ? -1 : stepOf(grid, cell, d)) {
    const a = q.h - fall * i / n, b = q.h - fall * (i + 1) / n;
    out.push([cell, Math.floor(Math.min(a, b)), Math.ceil(Math.max(a, b)) + up]);
  }
  return out;
}
/** The sections of the ground no track goes through. */
export function freeSections(p: Plant): readonly Section[] {
  if (!p.sections?.length) return [];
  const held = new Set<number>();
  for (const t of p.tracks) for (const q of t.path) if (q.fixed !== undefined) held.add(q.fixed);
  return p.sections.filter((s) => !held.has(s.id));
}
/** The free section one comes into on this tile going this way, its pieces in the order they are then ridden. */
export function entered(p: Plant, cell: number, d: Dir): Piece[] | undefined {
  for (const s of freeSections(p)) {
    if (s.path[0].cell === cell && s.first === d) return s.path;
    const n = s.path.length;
    if (s.both && s.path[n - 1].cell === cell && dirOf(p.grid, cell, s.path[n - 2].cell) === d) return [...s.path].reverse();
  }
}
/** Within a section: what comes next is of it too. */
export const inSection = (path: readonly Piece[], k: number): boolean => path[k]?.fixed !== undefined && path[k + 1]?.fixed === path[k].fixed;
/** Every path that stands on the ground. */
const standing = (p: Plant): readonly { path: readonly Piece[]; first?: Dir }[] => p.sections?.length ? [...p.tracks, ...freeSections(p)] : p.tracks;
/** The way piece `k` of a path goes; one that is long is the first of a loose track only. */
const wayOf = (grid: Grid, { path, first }: { path: readonly Piece[]; first?: Dir }, k: number): Dir => k ? dirOf(grid, path[k - 1].cell, path[k].cell) : first ?? 0;
export function takenBy(p: Plant): Taken {
  const taken: Taken = new Map();
  for (const t of standing(p)) {
    t.path.forEach((q, k) => {
      for (const [cell, low, high] of spread(p.grid, q, wayOf(p.grid, t, k))) for (let h = low; h <= high; h++) (taken.get(cell) ?? taken.set(cell, []).get(cell)!).push(h);
    });
  }
  return taken;
}
/** Whether something of a track stands on this tile between these levels, or too near. */
export function clash(p: Plant, cell: number, low: number, high: number): boolean {
  return standing(p).some((t) => t.path.some((q, k) => {
    const n = spanOf(q.make);
    if (n === 1) { if (q.cell !== cell) return false; } else if (farOf(p.grid, q.cell, cell) >= n) return false;
    return spread(p.grid, q, wayOf(p.grid, t, k)).some(([c, l, h]) => c === cell && l - high < CLEAR && low - h < CLEAR);
  }));
}
/** "": a track carrying `item` may have a piece on this tile at this height; else why not. `self`: its id. */
export function why(p: Plant, item: string, cell: number, h: number, self?: number, taken?: Taken): string {
  if (cell >= 0 && !inYard(p, cell)) return "La barrière est là : reste dans l’enceinte";
  if (!openCell(p, cell)) return "Un bâtiment ou le vide : impossible par là";
  const ground = groundOf(p, cell), solid = !!p.grid.solid[cell];
  if (h < ground) return "Le sol est plus haut : monte d’abord";
  if (h > ground + HIGH) return "Trop haut";
  // (a tree or a stone is passed over, not through)
  if (solid && h < ground + CLEAR) return "Un obstacle : monte pour passer au-dessus";
  const port = p.portAt.get(cell);
  if (port !== undefined && h < ground + CLEAR) {
    if (!shown(p, port)) return "Future porte : contourne";
    if (p.ports[port].out) return "C’est une sortie : passe plus haut";
    if (!takes(p, port, item)) return "Une autre entrée : contourne";
    if (h !== ground) return "Entre au ras du sol, ou passe plus haut";
    if (p.tracks.some((t) => t.id !== self && t.to && "port" in t.to && t.to.port === port)) return "Cette entrée est déjà prise";
  }
  const full = taken ? taken.get(cell)?.some((o) => Math.abs(o - h) < CLEAR) : clash(p, cell, h, h);
  return full ? "Une voie est déjà là : monte ou descends" : "";
}
