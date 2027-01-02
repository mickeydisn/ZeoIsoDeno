/**
 * The state of one run (`Site`), read back from what is asked: what stands, the start and the side its gate is on, the
 * local places (u along the front, v from the gate inward), the flag. Pure.
 */
import { standOf } from "./standing/stands.ts";
import type { GrowCell } from "../../../../game/growing/types.ts";
import type { Core } from "./standing/bodies.ts";
import { Earth, Fixed } from "./ground/earth.ts";
import { CORE_SIZES, coreOf, COURT_SIZE, type Family } from "../quarters/siteKinds.ts";
import { around, cap, hash, key, type Placed, SIDES, type Spot, spot } from "./researchTiles.ts";
import type { Stand } from "./standing/stand.ts";
import type { Street } from "./ground/streets.ts";
import { type Ask, AVENUE, type Cell, LANE_U, NONE, type Stamp, START_V } from "./types.ts";

export const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < (q & 3); i++) [x, y] = [-y, x];
  return [x, y];
};
type Kinds = Family["kinds"];
const sizeOf = (kinds: Kinds, kind: string) => kinds[kind] ?? (/^core\d$/.test(kind) ? CORE_SIZES[+kind.slice(4)] : { w: COURT_SIZE, d: COURT_SIZE });
/** The cells of a stamp, in the order of its tiles. */
function tilesUnder(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn" | "cells">): Spot[] {
  if (s.cells) return s.cells;
  const { w, d } = sizeOf(kinds, s.kind), [ax, ay] = turned(1, 0, s.turn), [bx, by] = turned(0, 1, s.turn), out: Spot[] = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) out.push({ x: s.x + i * ax + j * bx, y: s.y + i * ay + j * by });
  return out;
}
/** The cells before its front, those of the door first. */
function sideOf(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn">, side = 0): string[] {
  const { w, d } = sizeOf(kinds, s.kind), n = side % 2 ? d : w;
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2)).map((i) => {
    const [a, b] = side === 0 ? [i, -1] : side === 1 ? [w, i] : side === 2 ? [i, d] : [-1, i], [x, y] = turned(a, b, s.turn);
    return key(s.x + x, s.y + y);
  });
}
/** What marks the cells of a unit that are not of the kind of its roof. */
export const markOf = (bodies: Family["bodies"], kind: string): Omit<Cell, "k"> => bodies[kind].passage ? { pass: true } : bodies[kind].head ? { head: true } : bodies[kind].tower ? { tower: true } : {};
/** Whose a cell of line is: its unit, and the tower that took it. */
export const unitsAt = (c: Core) => c.by === undefined ? [c.unit] : [c.unit, c.by];

/** Everything one run shares. `side`, `tight`, `planned`, `stand` and `trodden` change on the way; `stamps`, `kept`, `wide`, `beds`, `ups` and `reserved` grow. */
export interface Site {
  age: number;
  ask: Ask;
  family: Family;
  KINDS: Kinds;
  manners: Family["manners"];
  bodies: Family["bodies"];
  courtKind: string;
  coreKind: string;
  /** Streets and walks (streets.ts), not the shortest way to each door. */
  streets: boolean;
  cellsOf: (s: Pick<Stamp, "kind" | "x" | "y" | "turn" | "cells">) => Spot[];
  doorsOf: (s: Pick<Stamp, "kind" | "x" | "y" | "turn">) => string[];
  middle: (s: Stamp) => Spot;
  isThing: (s: Stamp) => boolean;
  isField: (s: Stamp) => boolean;
  isBody: (s: Stamp) => boolean;
  isSlim: (s: Stamp) => boolean;
  hasDoor: (s: Stamp) => boolean;
  names: string[];
  kept: GrowCell[];
  stamps: Stamp[];
  encode: (t: Placed) => GrowCell;
  blocked: Set<string>;
  roads: Set<string>;
  /** The deposit the block asked for stands on (its tiles are blocked to all else), and the water it stands against. */
  seat: Set<string> | undefined;
  shore: Set<string> | undefined;
  /** The widened stretches of way (`GrowKind.way`): grown ground tiles, with the age of their paving. */
  wide: Map<string, number>;
  /** The planted squares (wayPieces.ts): nobody walks or builds there. */
  beds: Set<string>;
  free: (x: number, y: number) => boolean;
  earth: Earth;
  ups: Map<string, number>;
  /** The core, or the court a quarter of before already stands about. */
  big: boolean;
  startKind: string;
  /** The lines of the rectangle of the start seen from the gate. */
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  /** Its middle (half a tile off an even side: only for distances). */
  MID: Spot;
  us: number[];
  vs: number[];
  /** The side of the building the gate is on. */
  front: number;
  /** Local places: u along the front, v from the gate inward. */
  at: (u: number, v: number) => Spot;
  local: (p: Spot) => { u: number; v: number };
  court: Spot;
  /** The point the player gave, brought within the reach. */
  flag: Spot | undefined;
  /** The quarter lies behind its gate, but where a flag calls it before the gate, or once called it: then on both sides of an avenue (`AVENUE`) kept free to the gate. */
  before: boolean;
  first: number;
  inAvenue: (p: Spot) => boolean;
  /** The way in is two wide with these (streets.ts), on the side away from the sign. */
  gateSide: string[];
  lane: Set<string>;
  /** The walk round the start. */
  ring: Map<string, number>;
  deck: number;
  /** The stamp of the start. */
  side: Stamp | undefined;
  /** No room was found any more: what is only for the look gives way. */
  tight: boolean;
  /** What is worked out of what stands (`standIn`): dropped as soon as something more stands. */
  stand?: Stand;
  /** Where one could walk and where one walked to the last time it was asked, on the grid of the land. */
  trodden?: { open: Uint8Array; walked: Uint8Array };
  planned: Street[];
  /** Where the streets go or will go: nothing is built there. */
  reserved: Set<string>;
}

export const atStart = (reach: number) => {
  const f = new Fixed(reach);
  f.set("0,0", 0);
  return f;
};

/** The stamps of what stands, read back from the grown tiles. */
function readStamps(family: Family, courtKind: string, coreKind: string, names: readonly string[], kept: readonly GrowCell[], ups: ReadonlyMap<string, number>): Stamp[] {
  const { kinds: KINDS, bodies } = family, stamps: Stamp[] = [];
  const layers = new Map([...Object.keys(KINDS), courtKind, coreKind].map((k) => [cap(k), k]));
  for (const [x, y, n, turn] of kept) {
    const m = names[n].match(/^([A-Z][a-z_]+\d?)(Lone|[ABC])(\d*)$/), kind = m && layers.get(m[1]);
    if (kind && !+(m[3] || 0)) stamps.push({ kind, x, y, turn, look: m[2], up: ups.get(key(x, y))! });
    // a unit of a slim house too: `Head0` its first cell, `Line` the others, in order (slim.ts tells their looks)
    const p = names[n].match(/^([A-Z][a-z_]+\d?)(Head0|Line)$/), slim = p && layers.get(p[1]);
    if (slim && KINDS[slim].how === "slim") {
      if (p[2] === "Head0") stamps.push({ kind: slim, x, y, turn: 0, look: "Lone", up: ups.get(key(x, y))!, cells: [] });
      stamps.findLast((s) => s.kind === slim)!.cells!.push({ x, y });
    }
    // a unit of a body is told tile by tile: 0 its first cell, 1 the others of its line, 2 and 7 (the first too) a way through or a head, 6 the rest
    const b = names[n].match(/^([A-Z][a-z_]+\d?)(?:Line|Head|Turn|Fork)([01267])$/), body = b && layers.get(b[1]);
    if (!body || !bodies[body]) continue;
    if (b[2] === "0" || b[2] === "7") stamps.push({ kind: body, x, y, turn: 0, look: "Lone", up: ups.get(key(x, y))!, cells: [], line: [] });
    const s = stamps.findLast((s) => s.kind === body && s.line)!;
    s.cells!.push({ x, y });
    if (b[2] !== "6") s.line!.push({ k: key(x, y), ...(b[2] === "2" || b[2] === "7" ? markOf(bodies, body) : {}) });
  }
  // a wing leaves from the middle of its house, which stood before it: the cell of its line that is a tile of that house already is not told, but found
  const lined = new Map(stamps.flatMap((s) => (s.line ?? []).map(({ k }) => [k, s] as const)).reverse()), tiled = new Set(stamps.flatMap((s) => (s.cells ?? []).map((p) => key(p.x, p.y))));
  const order = new Map(stamps.map((s, i) => [s, i] as const));
  for (const s of stamps) {
    const k = s.line?.[0].k;
    // (a tower that took a joint of its house has that one cell)
    const d = k && lined.get(k) === s ? around(k).findIndex((mid, d) => !lined.has(mid) && tiled.has(mid) && (order.get(lined.get(around(mid)[d])!) ?? Infinity) < order.get(s)!) : -1;
    if (d >= 0) s.line!.unshift({ k: around(k!)[d] });
  }
  return stamps;
}

/** The side of the building the gate is on: along the road, else toward the camera, where there is room. */
function frontOf(site: Pick<Site, "ask" | "free" | "roads" | "earth" | "us" | "v1">, frame: readonly Spot[]): number {
  const { ask, free, roads, earth, us, v1 } = site;
  const room = (d: number) => {
    const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4];
    let n = 0;
    for (const u of us) for (let v = 0; v <= v1 + 1; v++) if (!free(u * sx - v * fx, u * sy - v * fy)) n++;
    return n;
  };
  const near = (d: number) => [1, 2, 3].flatMap((v) => [-3, -2, -1, 0, 1].map((u) => [u * SIDES[(d + 1) % 4][0] + v * SIDES[d][0], u * SIDES[(d + 1) % 4][1] + v * SIDES[d][1]])).filter(([x, y]) => roads.has(key(x, y))).length;
  const camera = hash(ask.seed, 3) < 0.5 ? [0, 3, 1, 2] : [3, 0, 2, 1];
  // where the court and the walk round it can stand, then where the least earth moves
  const moved = new Map(camera.map((d) => {
    const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4], cells = frame.map((q): Spot => ({ x: q.x * sx - q.y * fx, y: q.x * sy - q.y * fy }));
    return [d, earth.room(atStart(ask.reach)).best(cells)?.cost ?? NONE];
  }));
  return camera.sort((a, b) => +(moved.get(a) === NONE) - +(moved.get(b) === NONE) || room(a) - room(b) || near(b) - near(a) || moved.get(a)! - moved.get(b)!)[0];
}

export function readSite(age: number, ask: Ask, family: Family): Site {
  const { kinds: KINDS, manners, bodies } = family, courtKind = family.courts[age], coreKind = coreOf(age);
  const streets = age >= (manners.network ?? Infinity);
  // a stamp never moves: its rectangle is worked out once
  const under = new WeakMap<object, Spot[]>();
  const cellsOf: Site["cellsOf"] = (s) => {
    let cells = s.cells ?? under.get(s);
    if (!cells) under.set(s, cells = tilesUnder(KINDS, s));
    return cells;
  }, doorsOf: Site["doorsOf"] = (s) => sideOf(KINDS, s);
  const middle = (s: Stamp): Spot => {
    const c = cellsOf(s);
    return { x: (c[0].x + c[c.length - 1].x) / 2, y: (c[0].y + c[c.length - 1].y) / 2 };
  };
  const names = [...ask.from?.names ?? []], kept: GrowCell[] = [...ask.from?.grown ?? []];
  const ids = new Map([...names].map((n, i) => [n, i] as const).reverse()), nameId = (n: string) => {
    let id = ids.get(n);
    if (id === undefined) ids.set(n, id = names.push(n) - 1);
    return id;
  };
  const encode = (t: Placed): GrowCell => [t.x, t.y, nameId(t.name), t.turn, 0]; // one picture for each tile
  const blocked = new Set(ask.blocked), roads = new Set(ask.roads ?? []);
  const seat = ask.on && new Set(ask.on), shore = ask.shore && new Set(ask.shore);
  const wide = new Map(kept.flatMap(([x, y, n]) => { const m = names[n].match(/^Ground(\d)/); return m ? [[key(x, y), +m[1]] as [string, number]] : []; }));
  const beds = new Set(kept.flatMap(([x, y, n]) => /^Plants\d/.test(names[n]) ? [key(x, y)] : []));
  const free = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)) < ask.reach && !blocked.has(key(x, y)) && !roads.has(key(x, y));

  // ---------------------------------------------------------------- what stands
  const earth = new Earth(ask), ups = new Map<string, number>(kept.map(([x, y], i) => [key(x, y), ask.from?.relief?.[i] ?? 0]));
  const stamps = readStamps(family, courtKind, coreKind, names, kept, ups);
  // what it starts with: the core, or the court a quarter of before already stands about
  const big = !stamps.some((s) => s.kind === coreKind) && stamps.some((s) => s.kind === courtKind), startKind = big ? courtKind : coreKind;
  // the rectangle of the start seen from the gate, the lines of the walk round it, and its middle
  const { w, d } = sizeOf(KINDS, big ? "" : coreKind), u0 = LANE_U - Math.floor((w - 1) / 2), u1 = u0 + w - 1, v0 = START_V, v1 = v0 + d - 1;
  const MID: Spot = { x: (u0 + u1) / 2, y: (v0 + v1) / 2 }, span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const us = span(u0 - 1, u1 + 1), vs = span(v0 - 1, v1 + 1), frame = us.flatMap((u) => vs.map((v): Spot => ({ x: u, y: v })));
  const side = stamps.find((s) => s.kind === startKind);
  const front = side?.turn ?? frontOf({ ask, free, roads, earth, us, v1 }, frame);
  const [fx, fy] = SIDES[front], [sx, sy] = SIDES[(front + 1) % 4];
  const at = (u: number, v: number): Spot => ({ x: u * sx - v * fx, y: u * sy - v * fy });
  const local = (p: Spot) => ({ u: p.x * sx + p.y * sy, v: -(p.x * fx + p.y * fy) });
  if (ask.heart) {
    const l = local({ x: ask.heart[0], y: ask.heart[1] });
    MID.x = l.u, MID.y = l.v;
  }
  const court = at(MID.x, MID.y);
  // the flag gives a direction past the reach; the start is only a gate and a court
  const flag = (ask.from && ask.flag && (() => {
    const [dx, dy] = [ask.flag[0] - court.x, ask.flag[1] - court.y], far = Math.hypot(dx, dy), f = Math.min(1, ask.reach / (far || 1));
    return { x: court.x + dx * f, y: court.y + dy * f };
  })()) || undefined;
  const before = !!manners.around && !!ask.from || (!!flag && local(flag).v < 0) || stamps.some((s) => cellsOf(s).some((p) => local(p).v < 0)), first = before ? -Infinity : 0;
  const inAvenue = (p: Spot) => local(p).v < 1 && local(p).u >= AVENUE[0] && local(p).u <= AVENUE[1];
  const gateSide = [0, 1].map((v) => at(LANE_U - 1, v)).map((p) => key(p.x, p.y));
  const lane = new Set<string>([0, 1].map((v) => at(LANE_U, v)).map((p) => key(p.x, p.y))), ring = new Map<string, number>();
  // the sides of the ring are counted as those of the tiles: 0 front, then clockwise; a corner belongs to two
  for (const q of frame) if (q.x < u0 || q.x > u1 || q.y < v0 || q.y > v1) { const p = at(q.x, q.y); ring.set(key(p.x, p.y), 0); }

  const site: Site = {
    age, ask, family, KINDS, manners, bodies, courtKind, coreKind, streets, cellsOf, doorsOf, middle,
    isThing: (s) => KINDS[s.kind]?.how === "thing",
    isField: (s) => KINDS[s.kind]?.how === "field",
    isBody: (s) => !!s.line,
    isSlim: (s) => !!s.cells && !s.line,
    hasDoor: (s) => s !== site.side && !KINDS[s.kind]?.onto && standOf(KINDS[s.kind]).touch === "door",
    names, kept, stamps, encode, blocked, roads, seat, shore, wide, beds, free, earth, ups, big, startKind, u0, u1, v0, v1, MID, us, vs, front, at, local, court, flag, before, first, inAvenue, gateSide, lane, ring,
    deck: hash(ask.seed, 90),
    side, tight: false, planned: [], reserved: new Set(),
  };
  return site;
}

/** The position of a key, as a point. */
export const point = (k: string): Spot => ({ x: spot(k)[0], y: spot(k)[1] });
/** Something more stands: what was worked out of what stood goes (but `trodden`, which the next walk starts from). */
export function changed(site: Site): void {
  site.stand = undefined;
}
