/**
 * The buildings of the age-2 dungeon, grown as the houses of a quarter: a centre line of cells, one tile each, widened
 * to three tiles (voxelBuilding/kits/dungeonsCut.ts lays it). A stem first, then its arms one after the other, each
 * kept only if it fits: L, T, U or cross. The longest free arm ends in what heads the wing. Pure.
 */
type Spot = [number, number];
export type CampPlan = "I" | "L" | "T" | "U" | "X";
export const CAMP_PLANS: readonly CampPlan[] = ["T", "L", "X", "U", "T", "L", "I"];

export interface CampHouse {
  line: Spot[];
  /** The three cells of the wing end, from its front; empty: none. */
  head: Spot[];
  /** The tiles it stands on. */
  tiles: Spot[];
}

const key = (x: number, y: number) => `${x},${y}`;
const DIRS: readonly Spot[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The tiles of a centre line: three across a straight cell, the whole 3x3 of a bend or a crossing. */
export function lineTiles(line: readonly Spot[]): Spot[] {
  const has = new Set(line.map(([x, y]) => key(x, y))), out = new Map<string, Spot>();
  for (const [x, y] of line) {
    const [n, e, s, w] = DIRS.map(([dx, dy]) => has.has(key(x + dx, y + dy)));
    const joint = +n + +e + +s + +w > 2 || ((n || s) && (e || w));
    const across = (n || s), along = (e || w);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!joint && ((across && dy) || (along && dx))) continue;
        out.set(key(x + dx, y + dy), [x + dx, y + dy]);
      }
    }
  }
  return [...out.values()];
}

/** A house of this plan about `at`, or as much of it as `fits`; null: not even its stem. */
export function growHouse(rng: () => number, plan: CampPlan, at: Spot, fits: (tiles: Spot[]) => boolean): CampHouse | null {
  const int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const d = DIRS[int(0, 3)], n = plan === "X" ? int(11, 13) : plan === "U" ? int(7, 9) : int(7, 10);
  const stem = Array.from({ length: n }, (_, i): Spot => [at[0] + (i - (n >> 1)) * d[0], at[1] + (i - (n >> 1)) * d[1]]);
  if (!fits(lineTiles(stem))) return null;
  const line = [...stem], side = rng() < 0.5 ? 1 : -1;
  /** The free arms: their end and the way out, and their length from the last joint. */
  const arms: { end: Spot; out: Spot; long: number }[] = [];
  const arm = (from: Spot, sign: number, long: number): boolean => {
    const out: Spot = [-d[1] * sign, d[0] * sign];
    const cells = Array.from({ length: long }, (_, i): Spot => [from[0] + (i + 1) * out[0], from[1] + (i + 1) * out[1]]);
    if (!fits(lineTiles([...line, ...cells]))) return false;
    line.push(...cells);
    arms.push({ end: cells[long - 1], out, long });
    return true;
  };
  const mid = stem[n >> 1];
  if (plan === "L") arm(stem[n - 1], side, int(5, 7)) || arm(stem[n - 1], -side, int(4, 5));
  if (plan === "T") arm(mid, side, int(5, 6)) || arm(mid, -side, 4);
  if (plan === "X") arm(mid, side, int(5, 6)), arm(mid, -side, int(4, 5));
  if (plan === "U") {
    const s = arm(stem[0], side, int(5, 6)) ? side : -side;
    if (s !== side) arm(stem[0], s, 4);
    arm(stem[n - 1], s, int(5, 6));
  }
  // an end of the stem where no arm leaves is free too
  const joined = new Set(line.slice(n).map(([x, y]) => key(x, y)));
  const free = (i: number) => DIRS.every(([dx, dy]) => !joined.has(key(stem[i][0] + dx, stem[i][1] + dy)));
  const has = new Set(line.map(([x, y]) => key(x, y))), many = ([x, y]: Spot) => DIRS.filter(([dx, dy]) => has.has(key(x + dx, y + dy))).length;
  for (const [i, sign] of [[0, -1], [n - 1, 1]]) {
    if (!free(i)) continue;
    // how far back to the first joint
    let long = 0;
    while (long < n - 1 && many(stem[i - sign * long]) < 3) long++;
    arms.push({ end: stem[i], out: [d[0] * sign, d[1] * sign], long: long === n - 1 ? n : long });
  }
  const last = arms.filter((a) => a.long >= 4).sort((a, b) => b.long - a.long)[0];
  const head = last ? [0, 1, 2].map((i): Spot => [last.end[0] - i * last.out[0], last.end[1] - i * last.out[1]]) : [];
  return { line, head, tiles: lineTiles(line) };
}
