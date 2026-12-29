/** The line inside a tile: which drawing of the kit (monorailKit.ts), how it is turned, its length, the points along it. Pure. */
import { levelAt, nextKey, opposite, sidesOf, xyOf } from "./net.ts";
import type { Mono, MonoTile, MonoTrain, Side } from "./types.ts";

export type PieceName = "droite" | "virage" | "diagonale" | "raccord_gauche" | "raccord_droite";
export type ClimbName = "seule" | "debut" | "milieu" | "fin";
export interface Piece {
  name: PieceName;
  /** Quarter turns of the drawing: its +x goes to side `turn`. */
  turn: Side;
  /** The drawing runs from `to` to `from`. */
  mirrored: boolean;
  length: number;
}
type Track = Mono["track"];

/** Tiles of true length a car takes. */
export const CAR_SPACE = 1.12;

// ---------- the curves, in the drawing's frame: from the -x side ----------

/** A point (x, y) and the way (dx, dy) at the fraction `t` of the length. */
type Curve = (t: number) => [number, number, number, number];
const R2 = Math.SQRT1_2;

/** The kit's way into a diagonal (a Hermite curve), walked by true length. */
function into(s: 1 | -1): { at: Curve; length: number } {
  const a = [-0.5, 0], u = [0.7, 0], b = [0, s * 0.5], v = [0.7 * R2, s * 0.7 * R2];
  const point = (t: number) => {
    const t2 = t * t, t3 = t2 * t, k = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
    return [0, 1].map((i) => k[0] * a[i] + k[1] * u[i] + k[2] * b[i] + k[3] * v[i]);
  };
  const N = 64, pts = Array.from({ length: N + 1 }, (_, i) => point(i / N)), far = [0];
  for (let i = 1; i <= N; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = far[N];
  const at: Curve = (t) => {
    const d = t * length;
    let i = 1;
    while (i < N && far[i] < d) i++;
    const f = (d - far[i - 1]) / (far[i] - far[i - 1]), p = pts[i - 1], q = pts[i];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, q[0] - p[0], q[1] - p[1]];
  };
  return { at, length };
}

const CURVES: Record<PieceName, { at: Curve; length: number }> = {
  droite: { at: (t) => [t - 0.5, 0, 1, 0], length: 1 },
  virage: { at: (t) => { const q = t * Math.PI / 2; return [-0.5 + 0.5 * Math.sin(q), 0.5 - 0.5 * Math.cos(q), Math.cos(q), Math.sin(q)]; }, length: Math.PI / 4 },
  diagonale: { at: (t) => [-0.5 + 0.5 * t, 0.5 * t, 1, 1], length: R2 },
  raccord_gauche: into(1),
  raccord_droite: into(-1),
};

// ---------- which drawing ----------

const corner = (tile: MonoTile | undefined) => {
  const s = tile ? sidesOf(tile.links) : [];
  return s.length === 2 && s[1] !== opposite(s[0]) ? s : null;
};
/** 0 straight, 1 or 3: the way one turns coming in by `from` and leaving by `to`. */
export const turnDir = (from: Side, to: Side): number => (to - from + 6) % 4;

/** Is the tile beyond side `s` a turn the other way: does a staircase go on there? */
function stairs(track: Track, key: string, other: Side, s: Side): boolean {
  const next = track[nextKey(key, s)], sides = corner(next), back = opposite(s);
  if (!sides || !sides.includes(back)) return false;
  return turnDir(back, sides[0] === back ? sides[1] : sides[0]) !== turnDir(other, s);
}

const side = (n: number) => (((n % 4) + 4) % 4) as Side;
const made = (name: PieceName, turn: Side, mirrored: boolean): Piece => ({ name, turn, mirrored, length: CURVES[name].length });

/** Does this switch face another one over its third side, the two lines side by side: half of a scissors crossover? */
export function facesSwitch(track: Track, key: string): Side | null {
  const third = (k: string) => {
    const s = sidesOf(track[k]?.links ?? 0);
    return s.length === 3 ? s.find((l) => !s.includes(opposite(l)))! : null;
  };
  const t = third(key);
  return t !== null && third(nextKey(key, t)) === opposite(t) ? t : null;
}

/** The drawing that covers `from` -> `to` on this tile. It depends on the track only, not on the way one travels. */
export function piece(track: Track, key: string, from: Side, to: Side): Piece {
  const tile = track[key];
  if (to === opposite(from) || to === from) {
    // a climb rises to +x in the kit
    const turn = tile?.up ?? side(to % 2);
    return made("droite", turn, from !== side(turn + 2));
  }
  // a quarter of a turn: the drawing goes from side 2 to side 1
  const mirrored = to !== side(from + 3), turn = side((mirrored ? to : from) - 2);
  const two = corner(tile);
  if (!two) {
    const bent = facesSwitch(track, key);
    if (bent === null) return made("virage", turn, mirrored);
    const straight = from === bent ? to : from;
    return made(bent === side(straight + 3) ? "raccord_gauche" : "raccord_droite", side(straight - 2), from !== straight);
  }
  const [a, b] = two, onA = stairs(track, key, b, a), onB = stairs(track, key, a, b);
  if (onA === onB) return made(onA ? "diagonale" : "virage", turn, mirrored);
  const straight = onA ? b : a, bent = onA ? a : b;
  return made(bent === side(straight + 3) ? "raccord_gauche" : "raccord_droite", side(straight - 2), from !== straight);
}

// ---------- climbs ----------

/** Height (0 to 1) along a climb, t from its low end: the kit's CLIMB. */
const CLIMB: Record<ClimbName, (t: number) => number> = {
  seule: (t) => t * t * (3 - 2 * t), debut: (t) => t * t * (2 - t), milieu: (t) => t, fin: (t) => t * (1 + t - t * t),
};
const SLOPE: Record<ClimbName, (t: number) => number> = {
  seule: (t) => 6 * t * (1 - t), debut: (t) => t * (4 - 3 * t), milieu: () => 1, fin: (t) => 1 + 2 * t - 3 * t * t,
};
export const climbHeight = (name: ClimbName, t: number): number => CLIMB[name](t);

/** Which climb drawing: eased at each end that does not meet another climb the same way. */
export function climbName(track: Track, key: string): ClimbName {
  const up = track[key].up!;
  const below = track[nextKey(key, opposite(up))]?.up === up, above = track[nextKey(key, up)]?.up === up;
  return below ? (above ? "milieu" : "fin") : above ? "debut" : "seule";
}

// ---------- along the tiles of a train ----------

function sideTo(a: string, b: string): Side {
  const [ax, ay] = xyOf(a), [bx, by] = xyOf(b);
  return bx > ax ? 0 : by > ay ? 1 : bx < ax ? 2 : 3;
}

/** How the line crosses tile `i` of `tiles`: the sides come in and left by. At an end of the list, the other link. */
function ends(track: Track, tiles: string[], i: number): [Side, Side] {
  const key = tiles[i], links = sidesOf(track[key]?.links ?? 0);
  const from = i > 0 ? sideTo(key, tiles[i - 1]) : undefined, to = i < tiles.length - 1 ? sideTo(key, tiles[i + 1]) : undefined;
  const beyond = (s: Side) => (links.length === 2 ? links.find((l) => l !== s) : undefined) ?? opposite(s);
  if (from !== undefined) return [from, to ?? beyond(from)];
  if (to !== undefined) return [beyond(to), to];
  return [opposite(links[0] ?? 0), links[0] ?? 0];
}

const tileAt = (tiles: string[], s: number) => Math.max(0, Math.min(tiles.length - 1, Math.floor(s + 0.5)));
const pieceAt = (track: Track, tiles: string[], i: number) => piece(track, tiles[i], ...ends(track, tiles, i));

/** The place of `s` on the line: tile centres at whole x, y; `z` in levels; `yaw` in tile axes; `pitch` with a level worth a third of a tile. */
export function pointOn(track: Track, tiles: string[], s: number): { x: number; y: number; z: number; yaw: number; pitch: number } {
  const i = tileAt(tiles, s), key = tiles[i], u = Math.max(0, Math.min(1, s - i + 0.5));
  const [from, to] = ends(track, tiles, i), p = piece(track, key, from, to), curve = CURVES[p.name];
  let [x, y, dx, dy] = curve.at(p.mirrored ? 1 - u : u);
  if (p.mirrored) [dx, dy] = [-dx, -dy];
  for (let n = 0; n < p.turn; n++) [x, y, dx, dy] = [-y, x, -dy, dx];
  const [cx, cy] = xyOf(key), tile = track[key];
  let z = tile ? levelAt(tile, from) : 0, pitch = 0;
  if (tile?.up !== undefined) {
    const name = climbName(track, key), up = to === tile.up, t = up ? u : 1 - u;
    z = tile.h + CLIMB[name](t);
    pitch = Math.atan((up ? 1 : -1) * SLOPE[name](t) / 3 / curve.length);
  }
  return { x: cx + x, y: cy + y, z, yaw: Math.atan2(dy, dx), pitch };
}

/** The `s` that is `distance` of true length behind `at`: before the first tile too, for a train that comes out of a depot. */
export function back(track: Track, tiles: string[], at: number, distance: number): number {
  let i = tileAt(tiles, at), u = at - i + 0.5, length = pieceAt(track, tiles, i).length;
  while (distance > u * length && i > 0) {
    distance -= u * length;
    u = 1;
    length = pieceAt(track, tiles, --i).length;
  }
  return i - 0.5 + u - distance / length;
}

/** Tiles of true length from the middle of a car to each of its two trucks. */
const TRUCK = 0.34;
/**
 * A car whose middle is `distance` behind `at`: it rests on two trucks, so that it turns and leans little by little, and
 * lies across a bend. `x`, `y`, `z`, `yaw`, `pitch` as in `pointOn`; `from`, `to`: the tiles (indexes) under it.
 */
export function carOn(track: Track, tiles: string[], at: number, distance: number, half: number): { x: number; y: number; z: number; yaw: number; pitch: number; from: number; to: number } {
  const on = (d: number) => back(track, tiles, at, Math.max(0, d)), mid = pointOn(track, tiles, on(distance));
  const a = pointOn(track, tiles, on(distance + TRUCK)), b = pointOn(track, tiles, on(distance - TRUCK));
  const from = tileAt(tiles, on(distance + half)), to = tileAt(tiles, on(distance - half)), long = Math.hypot(b.x - a.x, b.y - a.y);
  // at the shut end of a depot both trucks are on one point
  if (long < TRUCK) return { ...mid, from, to };
  // half way between the line and the middle of the trucks: in a tight bend neither the middle nor the ends stray far
  return {
    x: (2 * mid.x + a.x + b.x) / 4, y: (2 * mid.y + a.y + b.y) / 4, z: (2 * mid.z + a.z + b.z) / 4,
    yaw: Math.atan2(b.y - a.y, b.x - a.x), pitch: Math.atan((b.z - a.z) / 3 / long), from, to,
  };
}

/** True length of a train: its wagons and its two engines. */
export const lengthOf = (train: { wagons: number }): number => (train.wagons + 2) * CAR_SPACE;
/** Where the tail of a train is: its wagons and two engines behind its head. */
export const tailOf = (track: Track, train: MonoTrain): number => back(track, train.tiles, train.at, lengthOf(train));
