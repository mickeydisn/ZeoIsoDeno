/**
 * How much farther a place is on foot than in a straight line: from the camp over dry ground and the bridges there
 * are, by squares of STEP tiles. Once the rules allow bridges, water may be crossed too: a new bridge costs BANK, and its water SWIM times the price.
 * Worked out again only when a path changes, so that looking for a place stays as fast.
 */
import { bridgeCost } from "../../roads/paths.ts";
import type { Point } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

const STEP = 3, HALF = 90, SIDE = 2 * HALF + 1, WIDE = STEP * SIDE, SWIM = 4, BANK = 60;
/** A way this much longer than the line, and this many tiles more, costs nothing; a place with no way at all costs NONE. */
const BENT = 1.3, SPARE = 10, NONE = 300;
const AROUND = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];

interface Field {
  stamp: string;
  /** The tiles asked so far. 0: not asked yet, 1: dry, 2: water. */
  ground: Uint8Array;
  long: Float32Array;
}
const fields = new WeakMap<Hands, Field>();

function fieldOf(p: Hands, camp: Point): Field {
  const { s, rules, world } = p, bridges = bridgeCost(s, rules) !== undefined, stamp = `${Object.keys(s.paths).length} ${bridges}`;
  let f = fields.get(p);
  if (f?.stamp === stamp) return f;
  f = { stamp, ground: f?.ground ?? new Uint8Array(WIDE * WIDE), long: new Float32Array(SIDE * SIDE).fill(Infinity) };
  fields.set(p, f);
  const { ground, long } = f, cell = (x: number, y: number) => (Math.round((y - camp.y) / STEP) + HALF) * SIDE + Math.round((x - camp.x) / STEP) + HALF;
  const laid = new Set(Object.keys(s.bridges).map((k) => cell(...k.split(",").map(Number) as [number, number])));
  /** Is the tile `a`, `b` tiles from the camp water? */
  const water = (a: number, b: number) => (ground[(b + HALF * STEP + 1) * WIDE + a + HALF * STEP + 1] ||= world.water(Math.round(camp.x) + a, Math.round(camp.y) + b) ? 2 : 1) === 2;
  const start = HALF * SIDE + HALF, rows: number[][] = [[start]];
  long[start] = 0;
  for (let c = 0; c < rows.length; c++) {
    for (const i of rows[c] ?? []) {
      if (long[i] !== c) continue;
      for (const [dx, dy, cost] of AROUND) {
        const x = i % SIDE + dx, y = Math.floor(i / SIDE) + dy, j = y * SIDE + x;
        if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) continue;
        // every tile of the step: a narrow river may run between two squares
        const from = (i % SIDE - HALF) * STEP, row = (Math.floor(i / SIDE) - HALF) * STEP;
        const wet = !laid.has(j) && (water(from + dx, row + dy) || water(from + 2 * dx, row + 2 * dy) || water(from + 3 * dx, row + 3 * dy));
        if (wet && !bridges) continue;
        const next = c + (wet ? SWIM * cost + (water(from, row) ? 0 : BANK) : cost);
        if (next >= long[j]) continue;
        long[j] = next;
        (rows[next] ??= []).push(j);
      }
    }
    delete rows[c];
  }
  return f;
}

/** Tiles more than it should be that the walk from the camp to `t` takes. */
export function goesRound(p: Hands, camp: Point, t: Point): number {
  const { long } = fieldOf(p, camp), x = Math.round((t.x - camp.x) / STEP) + HALF, y = Math.round((t.y - camp.y) / STEP) + HALF;
  if (x < 1 || y < 1 || x >= SIDE - 1 || y >= SIDE - 1) return 0;
  // the square of the place may fall in a pond: the best of those about it
  let best = long[y * SIDE + x];
  for (const [dx, dy] of AROUND) best = Math.min(best, long[(y + dy) * SIDE + x + dx]);
  // a step along an axis counts 2
  return best === Infinity ? NONE : Math.max(0, best * STEP / 2 - BENT * Math.hypot(t.x - camp.x, t.y - camp.y) - SPARE);
}
