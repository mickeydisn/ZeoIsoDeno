/**
 * Halls laid tile by tile (`Family.bodies`): a house is a centre line, widened to three tiles with the pictures of the
 * hall modules. A bend or a T of the line keeps its whole 3x3 `Turn` or `Fork`, a free end is the gable row of `End`,
 * and between them the rows of `Line` follow one another, so a house has any length, inner corners and courts. Pure.
 */
import { HALL_DOORS, HALL_PARTS } from "../../quarters/siteKinds.ts";
import { around, cap, key, SIDES, spot } from "../researchTiles.ts";

/** How a kind is laid as a body. */
export interface Body {
  /** Kinds of one roof: they may follow one another in a house. */
  roof: string;
  /** The row of its `Line` with the least on it: it fills what is left over of a length. */
  plain: number;
  /** Its `Line` is a way through the house, never cut: three tiles, between rows of its roof. One for each unit. */
  passage?: true;
  /** The rows of its `Line` follow one another in turn from the start of a run: none is the plain one. */
  cycle?: true;
  /**
   * A trade that ends a wing: this many rows of its own (`Head`), from its front to where the house begins. It stands at
   * the free end of a house, and nothing goes on past it. Its cells before them are of the kind of its roof.
   */
  head?: number;
  /**
   * A tower that is the bend or the crossing of a house, of one of these kinds: it draws the whole 3x3 of that joint, its
   * `Turn` or `Fork`, nine tiles for each of them in turn. Its unit is the wing that makes the joint, or the middle of
   * the joint alone when the house had it already.
   */
  tower?: readonly string[];
  /** An end of a wing that rather leaves from the side of a house. */
  side?: true;
  /** The only joint it is drawn for. Absent: both. */
  joint?: Joint;
}
/** A bend, a T. */
export type Joint = "Turn" | "Fork";
/** One cell of a centre line. */
export interface Core {
  kind: string;
  /** Whose it is: the place of its unit in the order given. */
  unit: number;
  pass?: boolean;
  /** One of the rows of a `Head`, counted from its front. */
  head?: number;
  /** The kind of tower that rises at this joint. */
  tower?: string;
  /** The unit of the tower, when the joint stood before it: it has the middle tile. */
  by?: number;
}
export interface BodyTile {
  name: string;
  turn: number;
  unit: number;
}
/** A tile before a door drawn on a house, and how well the camera sees that front. */
export interface BodyDoor {
  front: string;
  unit: number;
  seen: boolean;
}

const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < q; i++) [x, y] = [-y, x];
  return [x, y];
};
const openOf = (line: { has(k: string): boolean }, k: string) => around(k).flatMap((n, d) => line.has(n) ? [d] : []);
/** A bend or a T. */
const isJoint = (open: readonly number[]) => open.length > 2 || (open.length === 2 && (open[0] + 2) % 4 !== open[1]);

/** The kind of the ordinary rows of a unit: that of its roof for a way through or a head, but for the way or the head itself. */
export const shownKind = (kind: string, bodies: Readonly<Record<string, Body>>): string => bodies[kind].passage || bodies[kind].head ? bodies[kind].roof : kind;

/** The tiles and doors of the houses on these centre lines. */
export function shapeBodies(line: ReadonlyMap<string, Core>, bodies: Readonly<Record<string, Body>>): { tiles: Map<string, BodyTile>; doors: BodyDoor[] } {
  const tiles = new Map<string, BodyTile>(), doors: BodyDoor[] = [], taken = new Set<string>();
  const door = (k: string, side: number, far: number, unit: number) => {
    const [x, y] = spot(k), [dx, dy] = SIDES[side % 4];
    doors.push({ front: key(x + far * dx, y + far * dy), unit, seen: side % 4 === 0 || side % 4 === 3 });
  };
  const shown = (kind: string) => shownKind(kind, bodies);
  const put = (x: number, y: number, c: Core, part: string, i: number, turn: number, kind = shown(c.kind)) => tiles.set(key(x, y), { name: `${cap(kind)}${part}${i}`, turn, unit: c.unit });
  /** One row of a module, one tile long. */
  const slice = (k: string, part: string, row: number, q: number, kind?: string) => {
    const [x, y] = spot(k);
    for (let col = 0; col < 3; col++) {
      const [a, b] = turned(col - 1, 0, q);
      if (!tiles.has(key(x + a, y + b))) put(x + a, y + b, line.get(k)!, part, row * 3 + col, q, kind);
    }
  };
  for (const [k, c] of line) {
    const open = openOf(line, k);
    if (!isJoint(open)) continue;
    const part = open.length > 2 ? "Fork" : "Turn", q = [0, 1, 2, 3].find((q) => HALL_PARTS[part].every((s) => open.includes((s + q) % 4)))!, [x, y] = spot(k);
    const tower = c.tower ?? "", from = 9 * Math.max(0, bodies[tower]?.tower?.indexOf(shown(c.kind)) ?? 0);
    for (let i = 0; i < 9; i++) {
      const [a, b] = turned(i % 3 - 1, Math.floor(i / 3) - 1, q);
      put(x + a, y + b, i === 4 && c.by !== undefined ? { ...c, unit: c.by } : c, part, from + i, q, tower || undefined);
    }
    door(k, HALL_DOORS[part] + q, 2, c.unit);
    for (const t of [k, ...around(k)]) taken.add(t);
  }
  const ends: { k: string; open: number[]; q: number }[] = [];
  for (const [front, c] of line) {
    if (c.head !== 0) continue;
    // its rows, back to the house
    const cells = [front], next = (k: string, row: number) => around(k).find((n) => line.get(n)?.head === row && line.get(n)!.unit === c.unit);
    for (let k = next(front, 1); k; k = next(k, cells.length)) cells.push(k);
    const d = around(front).indexOf(cells[1]), q = (d + 2) % 4;
    cells.forEach((k, row) => (slice(k, "Head", row, q, c.kind), taken.add(k)));
    door(front, q, 1, c.unit);
    ends.push({ k: cells[cells.length - 1], open: [d], q });
  }
  const heads = ends.length;
  for (const k of line.keys()) {
    const open = openOf(line, k);
    if (open.length > 1 || taken.has(k)) continue;
    const q = open.length ? (open[0] + 2) % 4 : 0;
    ends.push({ k, open, q });
  }
  for (const e of ends.slice(heads)) {
    slice(e.k, "End", 0, e.q);
    door(e.k, e.q, 1, line.get(e.k)!.unit);
    taken.add(e.k);
  }
  /**
   * The rows between, from one end of a run: whole modules, and the plain row of the kind for what is left over. A way
   * through is the three rows of its own kind; the house shows it a closed side, its last row before and its first after.
   */
  const run = (cells: string[], q: number) => {
    const rows: (number | undefined)[] = [], through: (string | undefined)[] = [];
    cells.forEach((k, i) => {
      if (!line.get(k)!.pass) return;
      for (const [j, row] of [[i - 1, 0], [i, 1], [i + 1, 2]]) if (j >= 0 && j < cells.length) rows[j] = row, through[j] = line.get(k)!.kind;
    });
    for (let from = 0, to = 0; from < cells.length; from = to + 1) {
      for (to = from; to < cells.length && rows[to] === undefined; to++);
      const long = to - from, { plain, cycle } = bodies[shown(line.get(cells[from])!.kind)], fill = Array.from({ length: long - (cycle ? 0 : long % 3) }, (_, i) => i % 3);
      fill.splice(plain === 1 && fill.length ? 1 : plain ? fill.length : 0, 0, ...Array(cycle ? 0 : long % 3).fill(plain));
      if (long && from) fill[0] = 0;
      if (long && to < cells.length) fill[long - 1] = 2;
      fill.forEach((row, i) => rows[from + i] = row);
    }
    cells.forEach((k, i) => {
      slice(k, "Line", rows[i]!, q, through[i]);
      if (rows[i] === 1 && !through[i]) door(k, HALL_DOORS.Line + q, 2, line.get(k)!.unit);
      taken.add(k);
    });
  };
  const walk = (from: string, d: number) => {
    const out: string[] = [];
    for (let k = around(from)[d]; line.has(k) && !taken.has(k); k = around(k)[d]) out.push(k);
    return out;
  };
  // from the gable whose turn puts the door of its rows on a front the camera sees
  for (const e of [...ends].sort((a, b) => +(a.q > 1) - +(b.q > 1))) if (e.open.length) run(walk(e.k, e.open[0]), e.q);
  // between two joints
  for (const k of line.keys()) {
    if (taken.has(k)) continue;
    const q = openOf(line, k)[0] % 2 ? 1 : 0, d = q ? 1 : 0;
    let first = k;
    while (line.has(around(first)[d]) && !taken.has(around(first)[d])) first = around(first)[d];
    run([first, ...walk(first, d + 2)], q);
  }
  return { tiles, doors };
}

/** The houses of these centre lines: the cells that hang together. */
export function houses(line: { has(k: string): boolean; keys(): Iterable<string> }): Set<string>[] {
  const out: Set<string>[] = [], done = new Set<string>();
  for (const start of line.keys()) {
    if (done.has(start)) continue;
    const house = new Set([start]);
    for (const k of house) for (const n of around(k)) if (line.has(n)) house.add(n);
    for (const k of house) done.add(k);
    out.push(house);
  }
  return out;
}

/** The joint this cell is of its house. */
export function jointAt(line: { has(k: string): boolean }, k: string): Joint | null {
  const open = line.has(k) ? openOf(line, k) : [];
  return isJoint(open) ? open.length > 2 ? "Fork" : "Turn" : null;
}

/** I straight, L one bend, T one fork, U two bends about a court, Z two bends the other way, X more than that. */
export type Shape = "I" | "L" | "T" | "U" | "Z" | "X";
/** The shape of one house, from its cells. */
export function shapeName(house: { has(k: string): boolean; keys(): Iterable<string> }): Shape {
  const joints = [...house.keys()].filter((k) => isJoint(openOf(house, k)));
  if (!joints.length) return "I";
  const forks = joints.filter((k) => openOf(house, k).length > 2).length;
  if (joints.length === 1) return forks ? "T" : "L";
  if (joints.length > 2 || forks) return "X";
  // the arms past the two bends, across the row between them: both on one side of it, or not
  const across = spot(joints[0])[0] === spot(joints[1])[0] ? 1 : 0, arm = (k: string) => openOf(house, k).find((d) => d % 2 === across);
  return arm(joints[0]) === arm(joints[1]) ? "U" : "Z";
}
/** What a house may become: its shapes one after the other, and the cells of line it has at the end, about. */
export interface Plan {
  by: readonly Shape[];
  cells: number;
}
const PLANS = { I: { by: ["I"], cells: 9 }, L: { by: ["I", "L"], cells: 12 }, T: { by: ["I", "T"], cells: 13 }, U: { by: ["I", "L", "U"], cells: 17 }, Z: { by: ["I", "L", "Z"], cells: 15 } } as const;
/** The plans of the houses of a quarter, one after the other: two alike never follow. */
const DECK = ["U", "T", "L", "U", "Z", "T", "L", "I"] as const;
/** The plan of the house `n` of a quarter; `from`, 0 to 1, says where its deck begins. */
export const planOf = (n: number, from: number): Plan => PLANS[DECK[(n + Math.floor(from * DECK.length)) % DECK.length]];

/**
 * May the cells `added` join these centre lines (`line` holds them): no block of two by two, no cross, joints apart, each
 * arm long enough for its gable, a way through in a straight row, a court two tiles wide at least, one tile free between
 * two houses.
 */
export function lineFits(line: Pick<ReadonlyMap<string, Core>, "has" | "get">, added: readonly string[]): boolean {
  const house = new Set(added);
  for (const k of house) for (const n of around(k)) if (line.has(n)) house.add(n);
  const joints = [...house].filter((k) => isJoint(openOf(line, k))).map(spot);
  for (const k of house) {
    const open = openOf(line, k), [x, y] = spot(k);
    if (open.length > 3) return false;
    if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([i, j]) => line.has(key(x + i, y)) && line.has(key(x, y + j)) && line.has(key(x + i, y + j)))) return false;
    if (open.length === 1 && joints.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) return false;
    // a head keeps its rows: no joint in them, no way through beside them
    if (line.get(k)!.head !== undefined && (joints.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2) || open.some((d) => line.get(around(k)[d])!.pass))) return false;
    // a way through: its three rows, one of the house on each side before a gable or a joint, two before the next one
    if (line.get(k)!.pass) {
      const straight = (c: string) => line.has(c) && openOf(line, c).length === 2 && !isJoint(openOf(line, c));
      if (!straight(k) || !open.every((d) => [1, 2].every((n) => straight(key(x + n * SIDES[d][0], y + n * SIDES[d][1]))))) return false;
      if (joints.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 4)) return false;
      if ([...house].some((o) => o !== k && line.get(o)!.pass && Math.abs(spot(o)[0] - x) + Math.abs(spot(o)[1] - y) < 5)) return false;
    }
  }
  if (joints.some(([a, b], i) => joints.some(([c, d], j) => j > i && Math.max(Math.abs(a - c), Math.abs(b - d)) < 3))) return false;
  for (const k of added) {
    const [x, y] = spot(k), steps = new Map([[k, 0]]);
    for (const [t, n] of steps) for (const b of around(t)) if (line.has(b) && !steps.has(b)) steps.set(b, n + 1);
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        const other = key(x + i, y + j), far = Math.max(Math.abs(i), Math.abs(j));
        if (!line.has(other) || steps.get(other) === Math.abs(i) + Math.abs(j)) continue;
        if (far < (house.has(other) ? 5 : 4)) return false;
      }
    }
  }
  return true;
}
