/**
 * Port of PathFactory (iso-game/map/generator/city/pathFactory.ts) on the
 * simulator's map, with the same results: a best-first search that always
 * expands the lowest score, ties in the order tiles were found. The game sorts
 * its open list at each step; this uses a heap ordered by (score, order),
 * which picks the same tile, and sets instead of array lookups.
 */
import { Heap } from "../../../core/heap.ts";
import type { CityTile } from "./world.ts";

interface Open {
  score: number;
  seq: number;
  tile: CityTile;
}

export class PathFactory<T extends CityTile = CityTile> {
  maxLvlDiff = 1;
  propagateLimit = 2000;
  colapseLimit = 500;
  axeCount = 8;

  constructor(readonly world: { getTile(x: number, y: number): T }) {}

  static tilesMoveCount(t1: CityTile, t2: CityTile): number {
    const xd = Math.abs(Math.abs(t1.x) - Math.abs(t2.x));
    const yd = Math.abs(Math.abs(t1.y) - Math.abs(t2.y));
    const diag = Math.abs(xd - yd);
    const line = Math.max(xd, yd) - diag;
    return line + diag;
  }

  static canMove(t1: CityTile, t2: CityTile): boolean {
    return !t1.isBlock && !t2.isBlock && Math.abs(t1.lvl - t2.lvl) <= 2;
  }

  private isValideTile(tile: CityTile): boolean {
    return !tile.building && !tile.isBlock && tile.isLoaded;
  }

  private score(t1: CityTile, t2: CityTile): number {
    return PathFactory.tilesMoveCount(t1, t2) - (t1.building ? 100 : 0);
  }

  createPath(
    pStart: { x: number; y: number },
    pEnd: { x: number; y: number },
  ): T[] | null {
    const start = this.world.getTile(pStart.x, pStart.y);
    const end = this.world.getTile(pEnd.x, pEnd.y);
    const all = new Set<CityTile>([start]);
    const open = new Heap<Open>((a, b) => a.score < b.score || (a.score === b.score && a.seq < b.seq));
    let seq = 0;
    open.push({ score: this.score(start, end), seq: seq++, tile: start });
    const parent = new Map<CityTile, CityTile>();

    let i = 0;
    while (open.size && i++ < this.propagateLimit && !all.has(end)) {
      const best = open.pop()!.tile;
      const nears = this.axeCount === 4 ? best.nearTiles : best.nearSquareTiles;
      for (const n of nears) {
        if (
          PathFactory.canMove(best, n) && !all.has(n) && this.isValideTile(n)
        ) {
          all.add(n);
          parent.set(n, best);
          open.push({ score: this.score(n, end), seq: seq++, tile: n });
        }
      }
    }

    if (!all.has(end)) return null;
    const list: CityTile[] = [];
    let current: CityTile | undefined = end;
    i = 0;
    while (current && i++ < this.colapseLimit) {
      list.push(current);
      current = parent.get(current);
    }
    return list.reverse() as T[];
  }
}
