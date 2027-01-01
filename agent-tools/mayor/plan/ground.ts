/**
 * The land of a new game seen in coarse squares: where a quarter can stand, what each square holds, walking distances.
 * Imported by page.ts (no command of its own).
 * Gives `ground(rules, land)`: the squares (cells), the patches of each thing, `dist(a, b)` on foot round the water.
 */
import { explore } from "../../../libs/engine/game/mayor/see/atlas.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

/** Side of a square: a quarter and its street. */
export const SIDE = 18;
/** Squares about the camp on each side. */
const RING = 14;
export const CAMP = { x: 2, y: 2 };

export interface Cell {
  x: number;
  y: number;
  /** A quarter can be built there. */
  free: boolean;
  /** One can walk through. */
  walk: boolean;
  items: Set<string>;
}

export function ground(rules: Rules, land: string) {
  const world = realWorld(rules, undefined, undefined, land), level = world.view.growLand!({ placed: [], paths: {} } as never).level;
  const cells: Cell[] = [], W = 2 * RING + 1;
  for (let j = -RING; j <= RING; j++) {
    for (let i = -RING; i <= RING; i++) {
      const x = CAMP.x + i * SIDE, y = CAMP.y + j * SIDE;
      let wet = 0, ore = 0, n = 0;
      const levels: number[] = [];
      for (let a = -8; a <= 8; a += 2) {
        for (let b = -8; b <= 8; b += 2, n++) {
          if (world.water(x + a, y + b)) wet++;
          else levels.push(level(x + a, y + b));
          if (world.view.amount!(x + a, y + b) !== undefined) ore++;
        }
      }
      levels.sort((a, b) => a - b);
      const slope = levels.length ? levels[Math.floor(levels.length * 0.85)] - levels[Math.floor(levels.length * 0.15)] : 99;
      cells.push({ x, y, free: wet / n < 0.15 && slope <= 9 && (i !== 0 || j !== 0), walk: wet / n < 0.6, items: new Set() });
    }
  }
  const at = (x: number, y: number) => {
    const i = Math.round((x - CAMP.x) / SIDE) + RING, j = Math.round((y - CAMP.y) / SIDE) + RING;
    return i < 0 || j < 0 || i >= W || j >= W ? -1 : j * W + i;
  };
  const work = explore(rules, world.reader, CAMP);
  let next = work.next();
  while (!next.done) next = work.next();
  /** By thing: the squares that hold a patch of it, the nearest of the camp first. */
  const patches = new Map<string, number[]>();
  for (const [item, list] of Object.entries(next.value.items)) {
    const found: { c: number; d: number }[] = [];
    for (let k = 0; k < list.length; k += 4) {
      const c = at(list[k], list[k + 1]);
      if (c >= 0) cells[c].items.add(item), found.push({ c, d: Math.hypot(list[k] - CAMP.x, list[k + 1] - CAMP.y) });
    }
    patches.set(item, [...new Set(found.sort((a, b) => a.d - b.d).map((f) => f.c))]);
  }
  // on foot: the shortest way from square to square round the water
  const known = new Map<number, Float32Array>();
  const from = (a: number) => {
    let d = known.get(a);
    if (d) return d;
    known.set(a, d = new Float32Array(W * W).fill(9999));
    d[a] = 0;
    const open = [a];
    while (open.length) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (d[open[i]] < d[open[best]]) best = i;
      const c = open.splice(best, 1)[0], ci = c % W, cj = Math.floor(c / W);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const i = ci + di, j = cj + dj, n = j * W + i;
          if ((!di && !dj) || i < 0 || j < 0 || i >= W || j >= W) continue;
          const v = d[c] + SIDE * Math.hypot(di, dj) * (cells[n].walk ? 1 : 3);
          if (v < d[n]) d[n] = v, open.push(n);
        }
      }
    }
    return d;
  };
  /** A map for the page: one letter every `step` tiles. */
  const picture = (step = 3) => {
    const half = RING * SIDE + SIDE / 2, size = Math.floor(2 * half / step), rows: string[] = [];
    for (let j = 0; j < size; j++) {
      let row = "";
      for (let i = 0; i < size; i++) {
        const x = Math.round(CAMP.x - half + i * step), y = Math.round(CAMP.y - half + j * step);
        row += world.water(x, y) ? "w" : world.view.amount!(x, y) !== undefined ? "o" : world.view.blocked!([{ x, y }]) ? "r" : String(Math.max(0, Math.min(9, Math.floor(level(x, y) / 6))));
      }
      rows.push(row);
    }
    return { x0: CAMP.x - half, y0: CAMP.y - half, step, rows };
  };
  return { cells, patches, from, at, picture, camp: at(CAMP.x, CAMP.y) };
}
export type Ground = ReturnType<typeof ground>;
