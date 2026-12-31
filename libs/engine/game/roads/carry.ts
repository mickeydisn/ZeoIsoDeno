/**
 * The grid of the roads carried from the last one made. When a few path tiles or buildings change, only the ways around them are
 * worked out again (field.ts), and the doors, fields and networks that did not see the change are kept. Arrays are
 * copied, never changed: an older index keeps its own grid. `CARRY.check` makes a full build after each carried grid
 * and throws when they differ (the proof of the test files).
 */
import { ringPlaces, besidePlaces, cellPlaces } from "../sites/built.ts";
import { centerOf, doorsAt, netsOf, newGraphIndex, type GraphIndex } from "./graph.ts";
import { AROUND, blockedNow, COURT_HALF, grow, halfOf, idsOf, newField, newGrid, placeOf, placesOf, setWays, tileKey, type Grid, type WayEnv } from "./field.ts";
import { isBelt } from "./roads.ts";
import type { Placed, Point } from "../types.ts";

export const CARRY = { check: false, derived: 0, full: 0, kept: 0, dropped: 0, quiet: 0, first: 0, many: 0, room: 0 };
/** Past this many changed tiles a full build is as quick as the ways of all of them. */
const MAX_CHANGES = 600;

/** The last index whose grid was made, and the full builds still owed after the canals changed (the water follows them a step late). */
interface Last {
  g: GraphIndex;
  quiet: number;
}
/** One for each who asks: the rules and the drawing ask with other kinds and another water, and must not chase each other's grid away. */
let lasts: Last[] = [];
const LASTS = 3;

/** The grid of `g`: carried from the last index when they agree, else made in full. */
export function gridFor(g: GraphIndex, built: { has(place: number): boolean }): Grid {
  const mine = lasts.find((l) => l.g.kinds === g.kinds && l.g.water === g.water), old = mine?.g;
  let quiet = mine?.quiet ?? 0;
  if (old && old.canals !== g.canals) quiet = 2;
  let derived: Derived | null = null;
  if (quiet > 0) quiet--, CARRY.quiet++;
  else if (!old?.grid) CARRY.first++;
  else derived = deriveGrid(old.grid, g, built, stoodOf(old, g));
  if (derived) {
    g.grid = derived.grid;
    CARRY.derived++;
    carry(old!, g, derived);
  } else {
    g.grid = newGrid(g.paths!, built, g.kinds!, g.water, g.courts);
    CARRY.full++;
  }
  // a copy: `g` starts from nothing when it is asked about other paths (refresh)
  lasts = [{ g: { ...g }, quiet }, ...lasts.filter((l) => l !== mine)].slice(0, LASTS);
  if (CARRY.check) verify(g, built);
  return g.grid;
}

/** What stands otherwise than before: the buildings set, taken off or grown (by the id of the whole), and the tiles they and the walls of the monorail took or left. */
interface Stood {
  ids: Set<number>;
  tiles: Point[];
}
function stoodOf(a: GraphIndex, b: GraphIndex): Stood {
  const ids = new Set<number>(), tiles: Point[] = [];
  // one that only grew inside its tiles: its courts tell what changes about it
  const other = (p: Placed, q: Placed | undefined) => {
    if (q && sameBuilding(p, q)) return;
    ids.add(p.id).add(p.part?.of ?? p.id);
    if (p.cells !== q?.cells) tiles.push(...p.cells);
  };
  for (const p of a.buildings.values()) other(p, b.buildings.get(p.id));
  for (const q of b.buildings.values()) other(q, a.buildings.get(q.id));
  if (a.walls !== b.walls) {
    for (const [one, two] of [[a.walls, b.walls], [b.walls, a.walls]]) for (const k of one ?? []) if (!two?.has(k)) {
      const at = k.indexOf(",");
      tiles.push({ x: Number(k.slice(0, at)), y: Number(k.slice(at + 1)) });
    }
  }
  return { ids, tiles };
}
function sameBuilding(p: Placed, q: Placed): boolean {
  const a = p.grow, b = q.grow;
  const same = a === b || (!!a && !!b && a.level === b.level && a.closed === b.closed && a.grown === b.grown && a.names === b.names && sameList(a.relief, b.relief));
  return p.id === q.id && p.cells === q.cells && p.x === q.x && p.y === q.y && p.part?.of === q.part?.of && same;
}
function sameList(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  return a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]));
}
const sameIds = (a: readonly number[], b: readonly number[] | undefined) => !!b && a.length === b.length && a.every((v, i) => v === b[i]);

/** The x and y of a tile, from its place (placeOf). */
function pointOf(p: number): Point {
  const r = ((p % 0x100000) + 0x100000) % 0x100000, y = r < 0x80000 ? r : r - 0x100000;
  return { x: (p - y) / 0x100000, y };
}

/**
 * The path tiles beside a court tile, as `touchOf` gives them, from the old ones: only what lies beside a changed tile is
 * looked for again. The level of every one is asked anew, for the land may have changed.
 */
function touchNow(old: Grid, g: GraphIndex, changed: Map<number, Point>): Map<number, number | undefined> {
  const paths = g.paths!, courts = g.courts!, out = new Map<number, number | undefined>(), again = new Map<number, Point>();
  for (const [p, t] of changed) {
    again.set(p, t);
    for (const d of AROUND) again.set(placeOf(t.x + d.x, t.y + d.y), { x: t.x + d.x, y: t.y + d.y });
  }
  for (const p of old.touch.keys()) {
    if (again.has(p)) continue;
    const { x, y } = pointOf(p);
    out.set(p, courts.level?.(x, y));
  }
  const courtAt = (x: number, y: number) => {
    const k = tileKey(x, y);
    return courts.tiles.has(k) && !paths[k];
  };
  for (const [p, { x, y }] of again) {
    const v = paths[tileKey(x, y)];
    if (v && !isBelt(v) && AROUND.some((d) => courtAt(x + d.x, y + d.y))) out.set(p, courts.level?.(x, y));
  }
  return out;
}

interface Derived {
  grid: Grid;
  /** The places whose tile appeared, went, or changed its kind, half, court level or path level. */
  changed: Map<number, Point>;
  /** The ids whose ways changed: a settled tile among them spoils a field that would carry over. */
  ways: Set<number>;
  /** The dearest way grew: the rings of the fields are too short for it. */
  grew: boolean;
  /** The buildings that are not as they were. */
  stood: ReadonlySet<number>;
}

/** The grid of `g` as the grid `old` changes in the tiles that differ; null: too many, or no room for the new ones. */
function deriveGrid(old: Grid, g: GraphIndex, built: { has(place: number): boolean }, stood: Stood): Derived | null {
  const paths = g.paths!, courts = g.courts!, kinds = g.kinds!, tiles = courts.tiles;
  const isPath = (k: string) => {
    const v = paths[k];
    return !!v && !isBelt(v);
  };
  const isCourt = (k: string) => tiles.has(k) && !paths[k];
  const changed = new Map<number, Point>(), met = new Uint8Array(old.count);
  for (const k of Object.keys(paths)) {
    const v = paths[k];
    if (!v || isBelt(v)) continue;
    const at = k.indexOf(","), x = Number(k.slice(0, at)), y = Number(k.slice(at + 1)), p = placeOf(x, y), i = old.place.get(p);
    if (i !== undefined) met[i] = 1;
    if (i === undefined || !old.path[i] || old.half[i] !== halfOf(kinds, v)) changed.set(p, { x, y });
  }
  for (const [k, level] of tiles) {
    if (paths[k]) continue;
    const at = k.indexOf(","), x = Number(k.slice(0, at)), y = Number(k.slice(at + 1)), p = placeOf(x, y), i = old.place.get(p);
    if (i !== undefined) met[i] = 1;
    if (i === undefined || old.path[i] || old.levels.get(p) !== level) changed.set(p, { x, y });
  }
  for (const [p, i] of old.place) if (!met[i]) changed.set(p, { x: old.x[i], y: old.y[i] });
  const touch = touchNow(old, g, changed);
  for (const [p, level] of touch) if (!old.touch.has(p) || old.touch.get(p) !== level) changed.set(p, pointOf(p));
  for (const p of old.touch.keys()) if (!touch.has(p)) changed.set(p, pointOf(p));
  if (changed.size > MAX_CHANGES) {
    CARRY.many++;
    return null;
  }

  const grid: Grid = {
    get id() { return idsOf(this); }, x: old.x.slice(), y: old.y.slice(), next: old.next.slice(), cost: old.cost.slice(), max: old.max, perLen: old.perLen,
    place: new Map(old.place), count: old.count, path: old.path.slice(), half: old.half.slice(), levels: placesOf(tiles), touch,
  };
  const ways = new Set<number>(), cap = old.x.length;
  for (const [p, { x, y }] of changed) {
    const k = tileKey(x, y), path = isPath(k);
    let i = grid.place.get(p);
    if (!path && !isCourt(k)) {
      if (i !== undefined) {
        grid.place.delete(p), grid.path[i] = 0;
        for (let s = i * 8; s < i * 8 + 8; s++) if (grid.next[s] >= 0) ways.add(i), grid.next[s] = -1, grid.cost[s] = 0;
      }
      continue;
    }
    if (i === undefined) {
      if (grid.count >= cap) {
        CARRY.room++;
        return null;
      }
      i = grid.count++, grid.x[i] = x, grid.y[i] = y;
      grid.place.set(p, i);
    }
    grid.path[i] = path ? 1 : 0;
    grid.half[i] = path ? halfOf(kinds, paths[k]!) : COURT_HALF;
  }
  // the tiles whose ways may change: those within two tiles of a changed one, or of what is built on or no more
  const near = new Set<number>();
  for (const { x, y } of [...changed.values(), ...stood.tiles]) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = grid.place.get(placeOf(x + dx, y + dy));
      if (i !== undefined) near.add(i);
    }
  }
  const at = (x: number, y: number) => grid.place.get(placeOf(x, y)) ?? -1;
  const env: WayEnv = { built, water: g.water, paths, levels: grid.levels }, asked = new Map<number, boolean>();
  const blocked = (x: number, y: number) => {
    const p = placeOf(x, y);
    let b = asked.get(p);
    if (b === undefined) asked.set(p, b = blockedNow(env, x, y));
    return b;
  };
  const before = new Int32Array(16);
  for (const i of near) {
    before.set(grid.next.subarray(i * 8, i * 8 + 8), 0);
    before.set(grid.cost.subarray(i * 8, i * 8 + 8), 8);
    setWays(grid, i, at, blocked, courts.opens);
    for (let d = 0; d < 8; d++) if (before[d] !== grid.next[i * 8 + d] || before[8 + d] !== grid.cost[i * 8 + d]) ways.add(i);
  }
  return { grid, changed, ways, grew: grid.max !== old.max, stood: stood.ids };
}

/** Carries the doors and the fields of `old` that the change leaves as they were; the rest is worked out again. */
function carry(old: GraphIndex, g: GraphIndex, d: Derived): void {
  const courtPlaces = placesOf(g.courts!.tiles), groups = new Set<number>(d.stood);
  for (const p of g.buildings.values()) {
    if (p.part && g.buildings.has(p.part.of)) continue; // by the doors of the whole
    // the ground a plain building opens a court from is read from the land, which may have changed
    const touched = ringPlaces(p.cells).some((at) => d.changed.has(at)) || cellPlaces(p.cells).some((at) => d.changed.has(at)) || (!p.grow && besidePlaces(p.cells).some(([at]) => courtPlaces.has(at)));
    if (touched) groups.add(p.part ? p.part.of : p.id);
  }
  for (const [id, list] of old.doors) {
    const b = g.buildings.get(id);
    if (b && !groups.has(b.part ? b.part.of : b.id)) g.doors.set(id, list);
  }
  for (const [a, f] of [...old.fields]) {
    const pa = g.buildings.get(a);
    const keep = !!pa && !d.stood.has(a) && !d.grew && sameIds(doorsAt(g, pa), old.doors.get(a)) && ![...d.ways].some((i) => f.rank[i] >= 0);
    if (!keep) {
      CARRY.dropped++;
      continue;
    }
    old.fields.delete(a);
    g.fields.set(a, f);
    CARRY.kept++;
  }
}

/** The proof: a full build of the same inputs gives the same tiles, ways, doors, networks and fields. Throws on a difference. */
function verify(g: GraphIndex, built: { has(place: number): boolean }): void {
  const fresh = newGraphIndex();
  Object.assign(fresh, { paths: g.paths, count: g.count, kinds: g.kinds, water: g.water, courts: g.courts, mono: g.mono, walls: g.walls, canals: g.canals });
  for (const [id, p] of g.buildings) fresh.buildings.set(id, p);
  fresh.grid = newGrid(g.paths!, built, g.kinds!, g.water, g.courts);
  sameGrid(g.grid!, fresh.grid);
  const at = (grid: Grid, ids: number[]) => ids.map((k) => placeOf(grid.x[k], grid.y[k]));
  for (const p of g.buildings.values()) if (!sameIds(at(g.grid!, doorsAt(g, p)), at(fresh.grid, doorsAt(fresh, p)))) throw new Error(`carry: doors of ${p.id}`);
  const links = (ix: GraphIndex) => {
    const nets = netsOf(ix);
    return JSON.stringify([...ix.buildings.values()].map((p) => doorsAt(ix, p).map((i) => [...nets.ids[nets.of[i]]].map((q) => q))));
  };
  if (links(g) !== links(fresh)) throw new Error("carry: networks");
  const place = (grid: Grid, k: number) => (k < 0 ? -1 : placeOf(grid.x[k], grid.y[k]));
  for (const [a, f] of g.fields) {
    const pa = g.buildings.get(a)!, t = newField(fresh.grid, centerOf(pa), doorsAt(fresh, pa));
    while (t.order.length < f.order.length && grow(fresh.grid, t));
    if (t.order.length < f.order.length) throw new Error(`carry: field of ${a} settles less`);
    for (let r = 0; r < f.order.length; r++) {
      const i = f.order[r], j = t.order[r];
      if (place(g.grid!, i) !== place(fresh.grid, j) || f.len[i] !== t.len[j] || place(g.grid!, f.from[i]) !== place(fresh.grid, t.from[j])) throw new Error(`carry: field of ${a} at ${r}`);
    }
  }
}

function sameGrid(a: Grid, b: Grid): void {
  if (a.place.size !== b.place.size) throw new Error("carry: tile count");
  for (const [p, i] of a.place) {
    const j = b.place.get(p);
    if (j === undefined || a.path[i] !== b.path[j] || a.half[i] !== b.half[j] || a.levels.get(p) !== b.levels.get(p)) throw new Error(`carry: tile ${p}`);
    for (let d = 0; d < 8; d++) {
      const na = a.next[i * 8 + d], nb = b.next[j * 8 + d];
      const pa = na < 0 ? -1 : placeOf(a.x[na], a.y[na]), pb = nb < 0 ? -1 : placeOf(b.x[nb], b.y[nb]);
      if (pa !== pb || (pa >= 0 && a.cost[i * 8 + d] !== b.cost[j * 8 + d])) throw new Error(`carry: way ${p} ${d}`);
    }
  }
  if (a.touch.size !== b.touch.size) throw new Error("carry: touch");
  for (const [p, v] of a.touch) if (!b.touch.has(p) || b.touch.get(p) !== v) throw new Error("carry: touch");
}
