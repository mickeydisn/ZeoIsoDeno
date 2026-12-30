/**
 * Houses two tiles wide (`SiteKind.how` "slim"): the trades of the harvest camp and of the farm. A house is a set of
 * cells, straight, in L or in U; a trade is an end of it, two corner tiles side by side, and what lies behind. The tiles
 * come only from the cells and whose they are. Cells of a unit are given with those of its end first. A house holds two
 * trades at most, and few units of each. Pure.
 */
import type { Family } from "../../quarters/siteKinds.ts";
import { around, cap, key, SIDES } from "../researchTiles.ts";

/** The most units of one trade in one house; past it, a new house. */
export const SLIM_UNITS = 3;

export type SlimPart = "Head0" | "Head1" | "Tail0" | "Tail1" | "Line" | "Door" | "Bend" | "Notch";
export type SlimSide = "out" | "along" | "door";
/** The parts in album order, their sides at turn 0 (N, E, S, W). */
export const SLIM_PARTS: readonly { part: SlimPart; sides: readonly [SlimSide, SlimSide, SlimSide, SlimSide] }[] = [
  { part: "Head0", sides: ["out", "along", "along", "out"] },
  { part: "Head1", sides: ["door", "out", "along", "along"] },
  { part: "Tail0", sides: ["out", "along", "along", "out"] },
  { part: "Tail1", sides: ["out", "out", "along", "along"] },
  { part: "Line", sides: ["out", "along", "along", "along"] },
  { part: "Door", sides: ["door", "along", "along", "along"] },
  { part: "Bend", sides: ["out", "along", "along", "out"] },
  { part: "Notch", sides: ["along", "along", "along", "along"] },
];

export interface SlimCell {
  x: number;
  y: number;
  kind: string;
  /** Whose it is: the order of the units is the order they came in. */
  unit: number;
}
export interface SlimTile {
  x: number;
  y: number;
  part: SlimPart;
  name: string;
  turn: number;
  unit: number;
}
/** A tile before a door (`front`, "x,y"), and whether the camera sees that front. */
export interface SlimDoor {
  front: string;
  unit: number;
  seen: boolean;
}
/** An end of a house: its two cells, the left one seen from inside first, and the side it looks to. */
export interface SlimEnd {
  cells: [string, string];
  side: number;
}
export type SlimShape = "I" | "L" | "U" | "Z" | "X";

type Cells = { has(k: string): boolean; keys(): Iterable<string> };
const DIAGONALS: readonly [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const outer = (cells: Cells, k: string) => around(k).flatMap((n, d) => cells.has(n) ? [] : [d]);
const freeDiagonals = (cells: Cells, k: string) => {
  const [x, y] = k.split(",").map(Number);
  return DIAGONALS.flatMap(([i, j], q) => cells.has(key(x + i, y + j)) ? [] : [q]);
};

/** The cells of the houses: those that hang together, in the order given. */
export function slimHouses(cells: readonly SlimCell[]): SlimCell[][] {
  const at = new Map(cells.map((c) => [key(c.x, c.y), c])), done = new Set<string>(), out: SlimCell[][] = [];
  for (const start of at.keys()) {
    if (done.has(start)) continue;
    const house = new Set([start]);
    for (const k of house) for (const n of around(k)) if (at.has(n)) house.add(n);
    for (const k of house) done.add(k);
    out.push(cells.filter((c) => house.has(key(c.x, c.y))));
  }
  return out;
}

/** Every pair of corners side by side that look the same way: two of them, four for a house two by two. */
export function slimEnds(cells: Cells): SlimEnd[] {
  const out: SlimEnd[] = [];
  for (const a of cells.keys()) {
    const open = outer(cells, a);
    for (let d = 0; d < 4; d++) {
      const b = around(a)[(d + 1) % 4];
      if (!open.includes(d) || !open.includes((d + 3) % 4) || !cells.has(b)) continue;
      const other = outer(cells, b);
      if (other.includes(d) && other.includes((d + 1) % 4)) out.push({ cells: [a, b], side: d });
    }
  }
  return out;
}

/** The two ends of one house: the end of the latest unit first. */
export function slimHouseEnds(house: readonly SlimCell[]): SlimEnd[] {
  const at = new Map(house.map((c, i) => [key(c.x, c.y), { ...c, i }])), all = slimEnds(at);
  const unit = (e: SlimEnd) => Math.max(...e.cells.map((k) => at.get(k)!.unit)), order = (e: SlimEnd) => e.cells.reduce((n, k) => n + at.get(k)!.i, 0);
  const [head, ...rest] = [...all].sort((a, b) => unit(b) - unit(a) || order(a) - order(b));
  if (!head) return [];
  const tail = rest.find((e) => !e.cells.some((k) => head.cells.includes(k)) && (all.length <= 2 || e.side === (head.side + 2) % 4));
  return tail ? [head, tail] : [head];
}

/** The tiles and the doors of the houses on these cells. A unit without the door of an end has one in its walls. */
export function shapeSlim(cells: readonly SlimCell[]): { tiles: SlimTile[]; doors: SlimDoor[] } {
  const tiles: SlimTile[] = [], doors: SlimDoor[] = [];
  const door = (k: string, side: number, unit: number) => doors.push({ front: around(k)[side], unit, seen: side === 0 || side === 3 });
  for (const house of slimHouses(cells)) {
    const at = new Map(house.map((c) => [key(c.x, c.y), c])), ends = slimHouseEnds(house), ofEnd = new Map<string, { part: SlimPart; turn: number }>();
    const two = new Set(house.map((c) => c.kind)).size > 1;
    ends.forEach((e, n) => e.cells.forEach((k, i) => ofEnd.set(k, { part: `${two || !n ? "Head" : "Tail"}${i}` as SlimPart, turn: e.side })));
    const own = house.map((c): SlimTile => {
      const k = key(c.x, c.y), open = outer(at, k);
      const { part, turn } = ofEnd.get(k) ?? (open.length === 0
        ? { part: "Notch" as const, turn: freeDiagonals(at, k)[0] ?? 0 }
        : open.length === 1
        ? { part: "Line" as const, turn: open[0] }
        : { part: "Bend" as const, turn: open.find((d) => open.includes((d + 3) % 4)) ?? open[0] });
      return { x: c.x, y: c.y, part, turn, unit: c.unit, name: `${cap(c.kind)}${part}` };
    });
    const served = new Set<number>();
    for (const t of own) if (t.part === "Head1") served.add(t.unit), door(key(t.x, t.y), t.turn, t.unit);
    // walls whose door the camera sees first
    for (const t of own.filter((t) => t.part === "Line").sort((a, b) => +(a.turn === 1 || a.turn === 2) - +(b.turn === 1 || b.turn === 2))) {
      if (served.has(t.unit)) continue;
      served.add(t.unit), t.part = "Door", t.name = t.name.replace(/Line$/, "Door");
      door(key(t.x, t.y), t.turn, t.unit);
    }
    tiles.push(...own);
  }
  return { tiles, doors };
}

/** I straight, L one bend, U two bends about a court, Z two bends the other way, X more than that. */
export function slimShape(cells: Cells): SlimShape {
  const notches = [...cells.keys()].filter((k) => !outer(cells, k).length).map((k) => freeDiagonals(cells, k)[0] ?? 0);
  if (notches.length < 2) return notches.length ? "L" : "I";
  return notches.length === 2 && (notches[0] - notches[1] + 4) % 2 === 1 ? "U" : "X";
}

/**
 * What is wrong with one house, null: nothing. Two tiles wide, two tiles free between its arms, I, L or U, two trades at
 * most, each with an end of its own and `SLIM_UNITS` units at most.
 */
export function slimFault(house: readonly SlimCell[]): string | null {
  const at = new Map(house.map((c) => [key(c.x, c.y), c]));
  if (at.size < 4) return "short";
  for (const [k, c] of at) {
    const open = outer(at, k);
    if (open.length > 2 || (open.length === 2 && (open[0] + 2) % 4 === open[1])) return "thin";
    if (!open.length && freeDiagonals(at, k).length !== 1) return "wide";
    if (!DIAGONALS.some(([i, j]) => at.has(key(c.x + i, c.y)) && at.has(key(c.x, c.y + j)) && at.has(key(c.x + i, c.y + j)))) return "thin";
    // what is near is near along the house too: no arm against another, a court two tiles wide at least
    const steps = new Map([[k, 0]]);
    for (const [t, n] of steps) if (n < 4) for (const b of around(t)) if (at.has(b) && !steps.has(b)) steps.set(b, n + 1);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (at.has(key(c.x + i, c.y + j)) && steps.get(key(c.x + i, c.y + j)) !== Math.abs(i) + Math.abs(j)) return "court";
  }
  if (slimHouses(house).length > 1) return "apart";
  const shape = slimShape(at);
  if (shape === "Z" || shape === "X") return "shape";
  if (at.size > 4 && slimEnds(at).length !== 2) return "ends";
  const kinds = new Set(house.map((c) => c.kind)), ends = slimHouseEnds(house);
  if (kinds.size > 2) return "trades";
  if ([...kinds].some((kind) => new Set(house.flatMap((c) => c.kind === kind ? [c.unit] : [])).size > SLIM_UNITS)) return "units";
  if (ends.length !== 2 || ends.some((e) => at.get(e.cells[0])!.kind !== at.get(e.cells[1])!.kind)) return "ends";
  return kinds.size > 1 && at.get(ends[0].cells[0])!.kind === at.get(ends[1].cells[0])!.kind ? "ends" : null;
}

/** The kinds that may share a house with `kind`. */
export function slimMates(family: Family, kind: string): string[] {
  const roof = family.kinds[kind]?.how === "slim" ? family.kinds[kind].roof : undefined;
  return roof ? Object.entries(family.kinds).flatMap(([other, k]) => other !== kind && k.how === "slim" && k.roof === roof ? [other] : []) : [];
}

/** The ways a house grows at `end`: the cells added, those of the new end first. `rows` straight, else a bend of two rows to a side. */
export function slimMoves(cells: Cells, end: SlimEnd): { cells: string[]; bend: boolean; rows: number }[] {
  const [a, b] = end.cells, d = end.side, out: { cells: string[]; bend: boolean; rows: number }[] = [];
  const go = (k: string, side: number, n: number) => {
    const [x, y] = k.split(",").map(Number);
    return key(x + n * SIDES[side % 4][0], y + n * SIDES[side % 4][1]);
  };
  for (const rows of [2, 1]) out.push({ cells: Array.from({ length: rows }, (_, i) => rows - i).flatMap((n) => [go(a, d, n), go(b, d, n)]), bend: false, rows });
  // a bend leaves from the last two rows; behind them an arm of two rows at least, or it is a stub
  const back = (n: number) => cells.has(go(a, d + 2, n)) && cells.has(go(b, d + 2, n));
  if (!back(1) || !back(2) || !back(3)) return out;
  for (const [side, s] of [[(d + 1) % 4, b], [(d + 3) % 4, a]] as const) {
    const s1 = go(s, d + 2, 1);
    out.push({ cells: [go(s, side, 2), go(s1, side, 2), go(s, side, 1), go(s1, side, 1)], bend: true, rows: 2 });
  }
  return out;
}

/** The cells of a small house for a picture, one or two trades; one trade and "I": two by two. A U of one trade is past `SLIM_UNITS`. */
export function slimExample(kinds: string[], shape: "I" | "L" | "U"): SlimCell[] {
  const out: SlimCell[] = [], [a, b = a] = kinds;
  /** A block of two columns and two rows, the column or the row of its end first. */
  const block = (kind: string, unit: number, x: number, y: number, end: "N" | "S" | "E") => {
    const at = end === "N" ? [[0, 0], [1, 0], [0, 1], [1, 1]] : end === "S" ? [[0, 1], [1, 1], [0, 0], [1, 0]] : [[1, 0], [1, 1], [0, 0], [0, 1]];
    out.push(...at.map(([i, j]) => ({ x: x + i, y: y + j, kind, unit })));
  };
  if (shape === "I") {
    block(a, 0, 0, 0, "N");
    if (kinds.length > 1) block(b, 1, 0, 2, "S");
  } else if (shape === "L") {
    block(b, 0, 2, 4, "E"), block(b, 1, 0, 4, "E"), block(a, 2, 0, 2, "N");
    // a fourth unit only where two trades share it
    if (a !== b) block(a, 3, 0, 0, "N");
  } else {
    block(b, 0, 4, 0, "N"), block(b, 1, 4, 2, "N"), block(b, 2, 4, 4, "N"), block(a, 3, 2, 4, "N");
    block(a, 4, 0, 4, "N"), block(a, 5, 0, 2, "N");
  }
  return out;
}
