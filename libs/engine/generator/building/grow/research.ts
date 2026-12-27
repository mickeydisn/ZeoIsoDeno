/**
 * The layout of a growing site: a court with a way round it, and buildings about them. The research buildings and the
 * homes share it, each with its own `Family` (researchKinds.ts, homesKinds.ts): its kinds, its courts, its manners.
 *
 *   start      a sign at the gate, the way in and the core of the building's age (one to four tiles), the walk round it. A
 *              quarter of an older save stands about its court of five by five, and goes on as it did
 *   units      each one stands whole where it fits best: near the court, facing it, what is tall on the far side from
 *              the camera, one tile free about it. Towers and lofts lean on the houses; a gallery covers one side of the
 *              way round the court; things stand in the gaps
 *   houses     the halls are laid tile by tile (bodies.ts): few houses, each with a plan of its own that its units follow,
 *              straight, L, T, U or Z, one tile free about each. A trade with a `head` is the end of a wing: past a gable,
 *              round a bend or out of a side, its front to the camera rather; the first of its roof begins the house
 *   ground     the way round the court and the shortest way to each door, in the paving of its age, its edge ragged
 *   edge       no fence: the halls, the galleries, bits of hedge, stones and trees say where it ends
 *
 *   levels     each building stands on one level, the one that moves the least earth near it; the ground follows the land
 *              between them (earth.ts). What moves much earth is a worse place, what no level fits is none
 *   flag       a point the player gave: the places toward it are better ones, and a way goes that way
 *
 * The file goes in that order: what stands, where the next unit stands (placement), what goes round it (ways). The ways
 * are laid anew each time and only read what stands. What was grown stays: everything is read back from the tiles. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growTypes.ts";
import { fieldPlace } from "../../voxelBuilding/kits/blockCells.ts";
import { type Core, houses, lineFits, type Plan, planOf, type Shape, shapeBodies, shapeName } from "./bodies.ts";
import { halves } from "../../../game/quarterHeights.ts";
import { Earth, Fixed, type Levels, spots } from "./earth.ts";
import { CORE_SIZES, coreOf, COURT_SIZE, type Family, LOOKS, RESEARCH } from "./researchKinds.ts";
import { layStreets, neededFor, planStreets, type Street } from "./streets.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "./wayPieces.ts";
import { around, cap, groundShape, hash, key, type Placed, SIDES, type Spot, spot } from "./researchTiles.ts";

/** One thing that stands: its tile 0 and how it is turned; the cell of its middle for a hall. */
export interface Stamp {
  kind: string;
  x: number;
  y: number;
  turn: number;
  look: string;
  /** Its level, from that of the start tile. */
  up: number;
  /** A unit of a house: its own tiles, not the rectangle of its kind, and its cells of the centre line. */
  cells?: Spot[];
  line?: Cell[];
}
/** A cell of a centre line: `pass` of a way through, `head` one of the rows of a head (its line goes from the house to its front). */
interface Cell {
  k: string;
  pass?: true;
  head?: true;
}
/** One house that stands: the cells of its centre line, its tiles, whose they are. */
interface House {
  cells: Set<string>;
  tiles: Set<string>;
  /** Its cells under a head: nothing goes on from them. */
  heads: Set<string>;
  units: Stamp[];
  roof: string;
  up: number;
  shape: Shape;
  plan: Plan;
}
/** A place for a unit, the cheaper the better. */
interface Found {
  s: Stamp;
  cost: number;
  /** A head whose front the camera sees. */
  shown?: boolean;
}

const LANE_U = -1;
/** How far from the gate the start begins: the walk round it takes the line before. */
const START_V = 3;
/** The first house stands this far from the middle of a small start: nearer, it has no room to turn. */
const OUT = 3;
const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < (q & 3); i++) [x, y] = [-y, x];
  return [x, y];
};
type Kinds = Family["kinds"];
const sizeOf = (kinds: Kinds, kind: string) => kinds[kind] ?? (/^core\d$/.test(kind) ? CORE_SIZES[+kind.slice(4)] : { w: COURT_SIZE, d: COURT_SIZE });
/** The cells of a stamp, in the order of its tiles. */
function tilesUnder(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn" | "cells">): Spot[] {
  if (s.cells) return s.cells;
  const { w, d } = sizeOf(kinds, s.kind);
  return Array.from({ length: w * d }, (_, i) => {
    const [a, b] = turned(i % w, Math.floor(i / w), s.turn);
    return { x: s.x + a, y: s.y + b };
  });
}
/** The cells before its front, those of the door first. */
function sideOf(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn">, side = 0): string[] {
  const { w, d } = sizeOf(kinds, s.kind), n = side % 2 ? d : w;
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2)).map((i) => {
    const [a, b] = side === 0 ? [i, -1] : side === 1 ? [w, i] : side === 2 ? [i, d] : [-1, i], [x, y] = turned(a, b, s.turn);
    return key(s.x + x, s.y + y);
  });
}
/** The places tried for one unit, at most. */
const TRIES = 400;
/** Steps to a door past which no way is laid: a row is reached by its nearest doors, the others open on the grass. */
const FAR = 6;
/** The pull of the flag, for each tile nearer to it: a little more than what a tile away from the court costs. */
const PULL = 0.9;
/** Tiles past what stands where a place is looked for. */
const NEAR = 10;
/** What a place costs on the ground a house may still go on to. */
const CROWD = 5;
/** Before the gate, the tiles kept free of buildings, along the front. */
const AVENUE = [-2, 1];
/** What a tower gains by standing in the corner of a house, and a head by turning its front to the camera; what one more house costs a head. */
const NOOK = 14, FRONT = 9, NEW = 8;
/** What a building gains by sharing a wall with another where buildings stick (`manners.sticks`). */
const STICK = 5;
/** Rows of the hall laid before a head, to find it a better place. */
const MORE = [0, 1, 2, 3];
/** The cost of what cannot be. */
const NONE = 1e9;
/** The longest way laid toward the flag, and how near it must come to be worth laying. */
const SPUR = 10, NEARER = 3;

export function researchGrow(age: number, ask: GrowAsk, family: Family = RESEARCH): GrowAnswer {
  const { kinds: KINDS, manners } = family, courtKind = family.courts[age], coreKind = coreOf(age);
  const { bodies } = family, streets = age >= (manners.network ?? Infinity);
  const cellsOf = (s: Pick<Stamp, "kind" | "x" | "y" | "turn" | "cells">) => tilesUnder(KINDS, s), doorsOf = (s: Pick<Stamp, "kind" | "x" | "y" | "turn">) => sideOf(KINDS, s, KINDS[s.kind]?.nook ? 2 : 0);
  const middle = (s: Stamp): Spot => {
    const c = cellsOf(s);
    return { x: (c[0].x + c[c.length - 1].x) / 2, y: (c[0].y + c[c.length - 1].y) / 2 };
  };
  const names = [...ask.from?.names ?? []], kept: GrowCell[] = [...ask.from?.grown ?? []], stamps: Stamp[] = [];
  const nameId = (n: string) => names.indexOf(n) < 0 ? names.push(n) - 1 : names.indexOf(n);
  const encode = (t: Placed): GrowCell => [t.x, t.y, nameId(t.name), t.turn, 0]; // one picture for each tile
  const blocked = new Set(ask.blocked), roads = new Set(ask.roads ?? []);
  /** The widened stretches of way (`GrowKind.way`): grown ground tiles, with the age of their paving. */
  const wide = new Map(kept.flatMap(([x, y, n]) => { const m = names[n].match(/^Ground(\d)/); return m ? [[key(x, y), +m[1]] as [string, number]] : []; }));
  /** The planted squares (wayPieces.ts): nobody walks or builds there. */
  const beds = new Set(kept.flatMap(([x, y, n]) => /^Plants\d/.test(names[n]) ? [key(x, y)] : []));
  const free = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)) < ask.reach && !blocked.has(key(x, y)) && !roads.has(key(x, y));

  // ================================================================ what stands
  const earth = new Earth(ask), ups = new Map<string, number>(kept.map(([x, y], i) => [key(x, y), ask.from?.relief?.[i] ?? 0]));
  const atStart = () => {
    const f = new Fixed();
    f.set("0,0", 0);
    return f;
  };
  const layers = new Map([...Object.keys(KINDS), courtKind, coreKind].map((k) => [cap(k), k]));
  /** What marks the cells of a unit that are not of the kind of its roof. */
  const markOf = (kind: string): Omit<Cell, "k"> => bodies[kind].passage ? { pass: true } : bodies[kind].head ? { head: true } : {};
  for (const [x, y, n, turn] of kept) {
    const m = names[n].match(/^([A-Z][a-z]+\d?)(Lone|[ABC])(\d*)$/), kind = m && layers.get(m[1]);
    if (kind && !+(m[3] || 0)) stamps.push({ kind, x, y, turn, look: m[2], up: ups.get(key(x, y))! });
    // a unit of a body is told tile by tile: 0 its first cell, 1 the others of its line, 2 and 7 (the first too) a way through or a head, 6 the rest
    const b = names[n].match(/^([A-Z][a-z]+\d?)(?:Line|Head)([01267])$/), body = b && layers.get(b[1]);
    if (!body || !bodies[body]) continue;
    if (b[2] === "0" || b[2] === "7") stamps.push({ kind: body, x, y, turn: 0, look: "Lone", up: ups.get(key(x, y))!, cells: [], line: [] });
    const s = stamps.findLast((s) => s.kind === body && s.line)!;
    s.cells!.push({ x, y });
    if (b[2] !== "6") s.line!.push({ k: key(x, y), ...(b[2] === "2" || b[2] === "7" ? markOf(body) : {}) });
  }
  // a wing leaves from the middle of its house: the cell of its line that is a tile of that house already is not told, but found
  const lined = new Map(stamps.flatMap((s) => (s.line ?? []).map(({ k }) => [k, s] as const))), tiled = new Set(stamps.flatMap((s) => (s.cells ?? []).map((p) => key(p.x, p.y))));
  for (const s of stamps) {
    const k = s.line?.[0].k;
    const d = k ? around(k).findIndex((mid, d) => !lined.has(mid) && tiled.has(mid) && (lined.get(around(mid)[d]) ?? s) !== s) : -1;
    if (d >= 0) s.line!.unshift({ k: around(k!)[d] });
  }
  // what it starts with: the core, or the court a quarter of before already stands about
  const big = !stamps.some((s) => s.kind === coreKind) && stamps.some((s) => s.kind === courtKind), startKind = big ? courtKind : coreKind;
  /** The rectangle of the start seen from the gate, the lines of the walk round it, and its middle (half a tile off an even side: only for distances). */
  const { w, d } = sizeOf(KINDS, big ? "" : coreKind), u0 = LANE_U - Math.floor((w - 1) / 2), u1 = u0 + w - 1, v0 = START_V, v1 = v0 + d - 1;
  const MID: Spot = { x: (u0 + u1) / 2, y: (v0 + v1) / 2 }, span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const us = span(u0 - 1, u1 + 1), vs = span(v0 - 1, v1 + 1), frame = us.flatMap((u) => vs.map((v): Spot => ({ x: u, y: v })));
  let side = stamps.find((s) => s.kind === startKind);
  const front = side?.turn ?? frontOf();
  const [fx, fy] = SIDES[front], [sx, sy] = SIDES[(front + 1) % 4];
  /** Local places: u along the front, v from the gate inward. */
  const at = (u: number, v: number): Spot => ({ x: u * sx - v * fx, y: u * sy - v * fy });
  const local = (p: Spot) => ({ u: p.x * sx + p.y * sy, v: -(p.x * fx + p.y * fy) });
  const court = at(MID.x, MID.y);
  // the flag gives a direction past the reach; the start is only a gate and a court
  const flag = ask.from && ask.flag && (() => {
    const [dx, dy] = [ask.flag[0] - court.x, ask.flag[1] - court.y], far = Math.hypot(dx, dy), f = Math.min(1, ask.reach / (far || 1));
    return { x: court.x + dx * f, y: court.y + dy * f };
  })();
  /** The quarter lies behind its gate, but where a flag calls it before the gate, or once called it: then on both sides of an avenue (`AVENUE`) kept free to the gate. */
  const before = !!manners.around && !!ask.from || (!!flag && local(flag).v < 0) || stamps.some((s) => cellsOf(s).some((p) => local(p).v < 0)), first = before ? -Infinity : 0;
  /** The way in is two wide with these (streets.ts), on the side away from the sign. */
  const gateSide = [0, 1].map((v) => at(LANE_U - 1, v)).map((p) => key(p.x, p.y));
  const lane = new Set<string>([0, 1].map((v) => at(LANE_U, v)).map((p) => key(p.x, p.y))), ring = new Map<string, number>();
  // the sides of the ring are counted as those of the tiles: 0 front, then clockwise; a corner belongs to two
  for (const q of frame) if (q.x < u0 || q.x > u1 || q.y < v0 || q.y > v1) { const p = at(q.x, q.y); ring.set(key(p.x, p.y), 0); }

  /** The side of the building the gate is on: along the road, else toward the camera, where there is room. */
  function frontOf(): number {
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
      return [d, earth.room(atStart()).best(cells)?.cost ?? NONE];
    }));
    return camera.sort((a, b) => +(moved.get(a) === NONE) - +(moved.get(b) === NONE) || room(a) - room(b) || near(b) - near(a) || moved.get(a)! - moved.get(b)!)[0];
  }

  if (!ask.from) {
    const c = at(u0, v0), s: Stamp = { kind: startKind, x: c.x, y: c.y, turn: front, look: "Lone", up: 0 };
    if ([...cellsOf(s), ...[...ring.keys(), ...lane].map((k) => ({ x: spot(k)[0], y: spot(k)[1] }))].some((p) => !free(p.x, p.y))) return { ok: false, why: "no_room" };
    const flat = earth.room(atStart()).best(spots([...cellsOf(s).map((p) => key(p.x, p.y)), ...ring.keys()]));
    if (!flat) return { ok: false, why: "no_room" };
    s.up = flat.up;
    kept.push(encode({ x: 0, y: 0, name: "HouseStart", turn: front })), ups.set("0,0", 0);
    stamps.push(s), kept.push(...tilesOf(s).map(encode)), raise(s);
  }

  function tilesOf(s: Stamp): Placed[] {
    if (s.line) return unitTiles(s);
    const c = cellsOf(s);
    return c.map((p, i) => ({ ...p, name: `${cap(s.kind)}${s.look}${c.length > 1 ? i : ""}`, turn: s.turn }));
  }
  const inAvenue = (p: Spot) => local(p).v < 1 && local(p).u >= AVENUE[0] && local(p).u <= AVENUE[1];
  function raise(s: Stamp): void {
    for (const p of cellsOf(s)) ups.set(key(p.x, p.y), s.up);
  }
  /** The levels nothing may change any more: what stands, the tiles before the doors that never move, the walk round the court. */
  function pins(more: readonly Stamp[] = []): Fixed {
    const out = new Fixed();
    if (earth.flat) return out;
    const yard = side?.up ?? 0;
    for (const k of ring.keys()) out.set(k, yard, true);
    for (const s of [...stamps, ...more]) if (hasDoor(s)) for (const k of doorsOf(s).slice(0, 2)) if (free(...spot(k))) out.set(k, s.up, true);
    for (const [k, v] of ups) out.set(k, v);
    for (const s of more) for (const p of cellsOf(s)) out.set(key(p.x, p.y), s.up);
    return out;
  }
  const hasDoor = (s: Stamp) => s !== side && !["hall", "side", "thing", "field"].includes(KINDS[s.kind]?.how ?? "");
  const isBody = (s: Stamp) => !!s.line;
  /** The centre lines of these units: a cell belongs to the first that has it. */
  function lineOf(all: readonly Stamp[]): Map<string, Core> {
    const out = new Map<string, Core>();
    all.forEach((s, unit) => {
      s.line?.forEach(({ k, pass, head }, i, l) => { if (!out.has(k)) out.set(k, { kind: s.kind, unit, ...(pass ? { pass } : {}), ...(head ? { head: l.length - 1 - i } : {}) }); });
    });
    return out;
  }
  /** The tiles of a new unit as they are kept: those of its line first, the first of all marked 0. Those its house has are not laid again. */
  function unitTiles(s: Stamp): Placed[] {
    const own = new Set(s.cells!.map((p) => key(p.x, p.y))), of = new Map(s.line!.filter((l) => own.has(l.k)).map((l, i) => [l.k, l.pass || l.head ? (i ? 2 : 7) : i ? 1 : 0]));
    const all = [...new Set([...of.keys(), ...own])];
    return all.map((k) => ({ x: spot(k)[0], y: spot(k)[1], name: `${cap(s.kind)}${bodies[s.kind].head ? "Head" : "Line"}${of.get(k) ?? 6}`, turn: 0 }));
  }
  /** Gives each unit of a body the tiles it now has; what a unit taken back leaves uncovered is bare. */
  function reshape(): void {
    const own = stamps.filter(isBody);
    if (!own.length) return;
    const { tiles } = shapeBodies(lineOf(own), bodies);
    for (const s of own) s.cells = [];
    for (const [k, t] of tiles) own[t.unit].cells!.push({ x: spot(k)[0], y: spot(k)[1] });
    for (const s of own) raise(s);
  }
  /** The houses of these units as they would be, and the tiles of their ways through. */
  function shapeOf(all: readonly Stamp[]) {
    const own = all.filter(isBody), line = lineOf(own), { tiles, doors } = shapeBodies(line, bodies);
    const through = [...tiles].filter(([, t]) => bodies[own[t.unit].kind].passage && /Line[345]$/.test(t.name) && bodies[t.name.slice(0, t.name.indexOf("Line")).toLowerCase()]?.passage).map(([k]) => k);
    return { own, line, tiles, doors, through };
  }
  type Shaped = ReturnType<typeof shapeOf>;
  /** The ground just past each end of the ways through: nothing is built there. */
  const passed = ({ tiles, through }: Shaped): string[] => through.flatMap((k) => around(k).filter((n) => !tiles.has(n)));
  /**
   * The doors drawn on the houses that somebody can come to, those the camera sees first, at least one for each house; each
   * is held at the level of its house in `fixed`. Null: a house has none.
   */
  function bodyDoors({ own, line, tiles, doors }: Shaped, from: ReadonlyMap<string, string>, fixed: Fixed): { door: string; unit: Stamp }[] | null {
    const out: { door: string; unit: Stamp }[] = [], solid = solids(), has = new Set<number>();
    if (!own.length) return out;
    const rank = (d: (typeof doors)[number]) => (d.seen ? 0 : 3) + Math.hypot(spot(d.front)[0] - court.x, spot(d.front)[1] - court.y);
    for (const d of [...doors].sort((a, b) => rank(a) - rank(b))) {
      const s = own[d.unit];
      if (!from.has(d.front) || tiles.has(d.front) || solid.has(d.front) || !earth.holds(fixed, d.front, s.up, true)) continue;
      has.add(d.unit), fixed.set(d.front, s.up, true), out.push({ door: d.front, unit: s });
    }
    return houses(line).every((h) => [...h].some((k) => has.has(line.get(k)!.unit))) ? out : null;
  }
  const solids = () => new Map([["0,0", ""], ...[...beds].map((k) => [k, "bed"] as [string, string]), ...stamps.filter((s) => KINDS[s.kind]?.how !== "side").flatMap((s, i) => cellsOf(s).map((p) => [key(p.x, p.y), `${s.kind} ${i}`] as [string, string]))]);
  const isThing = (s: Stamp) => KINDS[s.kind]?.how === "thing";
  const isField = (s: Stamp) => KINDS[s.kind]?.how === "field";
  /** The ground somebody can walk to from the gate, once `more` stand too; null: something is shut in. */
  function reach(more: Stamp[] = []): Map<string, string> | null {
    const all = [...stamps, ...more], full = solids(), shape = shapeOf(all);
    for (const s of more) for (const p of cellsOf(s)) full.set(key(p.x, p.y), "+");
    for (const k of shape.through) full.delete(k);
    const start = [...lane][0], from = new Map(full.has(start) ? [] : [[start, ""]]);
    for (const k of from.keys()) {
      for (const n of around(k)) {
        const [x, y] = spot(n), p = local({ x, y });
        if (!from.has(n) && !full.has(n) && free(x, y) && p.v >= first) from.set(n, k);
      }
    }
    const seen = (k: string) => from.has(k);
    for (const s of all) {
      // (a hall that is no unit of a house is a module of an old save: it stands, and nothing more)
      if (["side", "hall"].includes(KINDS[s.kind]?.how ?? "") || s === side) continue;
      if (!(isThing(s) || isField(s) ? cellsOf(s).flatMap((p) => around(key(p.x, p.y))) : doorsOf(s).slice(0, 2)).some(seen)) return null;
    }
    if (![...ring.keys(), ...lane, ...wide.keys(), ...passed(shape)].every(seen)) return null;
    return bodyDoors(shape, from, pins(more)) ? from : null;
  }

  // ================================================================ placement: where one more unit stands
  const deck = hash(ask.seed, 90);
  /** The houses that stand. */
  function housesOf({ own, line, tiles }: Shaped): House[] {
    const at = new Map<Stamp, House>(), out = houses(line).map((cells, i): House => {
      const units = [...new Set([...cells].map((c) => own[line.get(c)!.unit]))], first = own.find((s) => units.includes(s))!;
      const house: House = { cells, tiles: new Set(), heads: new Set([...cells].filter((c) => line.get(c)!.head !== undefined)), units, roof: bodies[first.kind].roof, up: first.up, shape: shapeName(cells), plan: planOf(i, deck) };
      for (const s of units) at.set(s, house);
      return house;
    });
    for (const [k, t] of tiles) at.get(own[t.unit])?.tiles.add(k);
    return out;
  }
  /** Does the passage at the back of this trade go into a wall of these tiles, flat about it. */
  const joins = (o: Stamp, wall: { has(k: string): boolean }): boolean => {
    const { joint = 0, w, d } = KINDS[o.kind], x = joint + (w - 1) / 2;
    return [x - 0.6, x + 0.6].every((i) => { const [a, b] = turned(Math.round(i), d, o.turn); return wall.has(key(o.x + a, o.y + b)); });
  };
  /** Is this tile past the line of the back of this trade. */
  const behind = (o: Stamp, k: string): boolean => {
    const [bx, by] = SIDES[(o.turn + 2) % 4], [x, y] = spot(k);
    return cellsOf(o).every((p) => (x - p.x) * bx + (y - p.y) * by >= 1);
  };
  /** The place `a`, `b` of the drawing of this one. */
  const wallOf = (s: Stamp, a: number, b: number): [number, number] => {
    const [x, y] = turned(a, b, s.turn);
    return [s.x + x, s.y + y];
  };
  /** Is this tile on the two sides of a tower that stand in the corner of a house. */
  const inCorner = (s: Stamp, r: string): boolean => {
    const [a, b] = turned(spot(r)[0] - s.x, spot(r)[1] - s.y, 4 - s.turn);
    return a < 0 || b < 0;
  };
  /** No room was found any more: what is only for the look gives way. */
  let tight = false;
  /** Before each head, two tiles nothing is built on: it is seen, and a way comes to it. */
  const beforeHeads = ({ tiles, doors }: Shaped): string[] => doors.flatMap(({ front }) => around(front).flatMap((h, d) => /Head1$/.test(tiles.get(h)?.name ?? "") && tiles.get(h)!.turn === (d + 2) % 4 ? [front, ...(tight ? [] : [around(front)[(d + 2) % 4]])] : []));
  /** The trades that stand against a house. */
  const leansOn = (house: House): Stamp[] => stamps.filter((o) => KINDS[o.kind]?.how === "lean" && cellsOf(o).some((p) => around(key(p.x, p.y)).some((b) => house.tiles.has(b))));
  /** Its length, but for the heads. */
  const sizeOfHouse = (house: House) => house.cells.size - house.heads.size;
  /** The ground a house that is not finished goes on to: past its gables, and beside its middle for a wing. */
  function growthOf(house: House): Set<string> {
    const out = new Set<string>();
    if (sizeOfHouse(house) >= house.plan.cells) return out;
    const strip = (c: string, d: number, from: number) => {
      const [x, y] = spot(c), [i, j] = SIDES[d], [a, b] = SIDES[(d + 1) % 4];
      for (let n = from; n < from + 6; n++) for (let m = -2; m <= 2; m++) out.add(key(x + n * i + m * a, y + n * j + m * b));
    };
    for (const c of house.cells) {
      const on = around(c).flatMap((t, d) => house.cells.has(t) ? [d] : []);
      if (on.length === 1 && !house.heads.has(c)) strip(c, (on[0] + 2) % 4, 1);
    }
    if (house.shape === "I" && house.plan.by.includes("T")) {
      const row = [...house.cells].filter((c) => !house.heads.has(c)).map(spot).sort((a, b) => a[0] - b[0] || a[1] - b[1]), mid = row[Math.floor(row.length / 2)], d = spot([...house.cells][0])[0] === spot([...house.cells][1])[0] ? 1 : 0;
      for (const side of [d, d + 2]) strip(key(...mid), side, 2);
    }
    return out;
  }
  /** The rectangle of all that stands: what makes it larger costs. */
  function bounds(full: ReadonlyMap<string, string>) {
    const xs = [...full.keys(), ...ring.keys()].map(spot), box = [Math.min(...xs.map((c) => c[0])), Math.min(...xs.map((c) => c[1])), Math.max(...xs.map((c) => c[0])), Math.max(...xs.map((c) => c[1]))], area = (box[2] - box[0] + 1) * (box[3] - box[1] + 1);
    const larger = (cells: readonly Spot[]) => {
      const w = [Math.min(box[0], ...cells.map((p) => p.x)), Math.min(box[1], ...cells.map((p) => p.y)), Math.max(box[2], ...cells.map((p) => p.x)), Math.max(box[3], ...cells.map((p) => p.y))];
      return ((w[2] - w[0] + 1) * (w[3] - w[1] + 1) - area) * 0.02;
    };
    return { box, larger };
  }
  /**
   * What stands beside a tile, corners too (but the small things); null: the tile itself is taken. `kept`: nothing is built
   * there; `v`: nor nearer to the gate than this.
   */
  function openGround(full: ReadonlyMap<string, string>, things: ReadonlySet<string>, kept: ReadonlySet<string>, v: number): (t: string) => readonly string[] | null {
    const known = new Map<string, string[] | null>();
    return (t) => {
      let by = known.get(t);
      if (by !== undefined) return by;
      const [x, y] = spot(t), p = { x, y };
      by = null;
      if (free(x, y) && !full.has(t) && !wide.has(t) && !ring.has(t) && !lane.has(t) && !kept.has(t) && !reserved.has(t) && local(p).v >= v && !(before && inAvenue(p))) {
        by = [];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const r = key(x + i, y + j); if (full.has(r) && !things.has(r)) by.push(r); }
      }
      return known.set(t, by), by;
    };
  }
  /** The ground looked at for a place: about what stands, farther is never worth it. */
  const search = (box: readonly number[]) => box.map((v, i) => Math.max(-ask.reach, Math.min(ask.reach, v + (i < 2 ? -NEAR : NEAR))));
  /** The first of these places, the cheapest first, that shuts nothing in. `more`: what a place costs besides, worked out only when its turn comes; null: it cannot be. */
  function cheapest(found: Found[], more: (s: Stamp) => number | null): Stamp | null {
    found.sort((a, b) => a.cost - b.cost);
    const known: Found[] = [];
    for (let i = 0, tries = 0; (i < found.length || known.length) && tries < TRIES;) {
      const best = known.reduce<Found | null>((a, b) => a && a.cost <= b.cost ? a : b, null);
      if (best && (i >= found.length || best.cost <= found[i].cost)) {
        if (tries++, reach([best.s])) return best.s;
        known.splice(known.indexOf(best), 1);
        continue;
      }
      const { s, cost } = found[i++], over = more(s);
      if (over !== null) known.push({ s, cost: cost + over });
    }
    return null;
  }
  /** The best place of one more `kind`. */
  function place(kind: string, n: number, group: readonly Stamp[] = [], against?: ReadonlySet<string>): Stamp | null {
    if (bodies[kind]) return placeBody(kind, n);
    if (KINDS[kind].how === "field") {
      // the third piece of an order stands on its own, the others against something; the other way where there is no room
      const alone = group.length === 2;
      return placeField(kind, n, group, alone) ?? placeField(kind, n, group, !alone);
    }
    const k = KINDS[kind], full = solids(), thing = k.how === "thing", standing = shapeOf(stamps);
    const things = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const kept = new Set([...passed(standing), ...beforeHeads(standing), ...(thing ? standing.doors.map((d) => d.front) : []), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
    const { box, larger } = bounds(full), same = stamps.filter((s) => s.kind === kind), look = LOOKS[(Math.floor(3 * hash(ask.seed, n, 9)) + group.length) % 3], found: Found[] = [], ups = new Map<Stamp, number>();
    const all = thing ? [] : housesOf(standing), later = new Set(all.flatMap((h) => [...growthOf(h)]));
    const hosts = k.how === "lean" ? all.map((house) => ({ house, taken: leansOn(house).length })) : [], hostAt = new Map(hosts.flatMap((h) => [...h.house.tiles].map((t) => [t, h] as const)));
    const beside = openGround(full, things, kept, thing ? first : before ? -Infinity : 1);
    const [x0, y0, x1, y1] = search(box);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (beside(key(x, y))) for (let turn = 0; turn < 4; turn++) {
          const s: Stamp = { kind, x, y, turn, look: thing ? look : "Lone", up: 0 }, cells = cellsOf(s);
          const rim = new Set<string>();
          if (!cells.every((p) => { const by = beside(key(p.x, p.y)); by?.forEach((r) => rim.add(r)); return by; })) continue;
          if (against && !cells.some((p) => around(key(p.x, p.y)).some((b) => against.has(b)))) continue;
          /** The sides of its tiles against another building, where they may. */
          const walls = manners.sticks && !thing ? shared(cells, full, things) : 0;
          const c = middle(s), l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
          const door = (turn + (k.nook ? 2 : 0)) % 4, [dx, dy] = SIDES[door], facing = (court.x - c.x) * dx + (court.y - c.y) * dy, aside = Math.abs((court.x - c.x) * dy) + Math.abs((court.y - c.y) * dx);
          let cost = 0.35 * hash(ask.seed, x, y, n);
          if (flag) cost += PULL * (thing ? 0.3 : 1) * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
          if (thing) {
            // beside a way, in a gap no larger thing can use
            const by = around(key(x, y)), ways = by.filter((b) => ring.has(b) || lane.has(b) || wide.has(b)).length, walls = by.filter((b) => full.has(b)).length;
            if (!ways && !walls) continue;
            if (by.some((b) => things.has(b))) continue;
            // the others of its unit: a few tiles away, along the ways, never piled up
            if (group.length) {
              const apart = Math.min(...group.map((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y))));
              if (apart < 3) continue;
              cost += 0.8 * Math.abs(apart - 4) + (ways ? 0 : 3);
            }
            cost += (ways ? 0 : 1.5) + (walls ? 0 : 2) + Math.abs(l.u) * 0.05 + (lane.has(by[turn]) || ring.has(by[turn]) ? 0 : 1) - (l.v < 2 && Math.abs(l.u - LANE_U) === 1 ? 2 : 0) + near(s, stamps.filter(isThing)) * 0.8;
          } else {
            // one tile free all round, but for the house it leans on
            const own = new Set(cells.map((p) => key(p.x, p.y)));
            if (k.nook) {
              // in the inner corner of a house, one wing along its W side and one along its N side; alone without one
              const host = hostAt.get(key(...wallOf(s, -1, 0)));
              if (rim.size && (!host || [...rim].some((r) => hostAt.get(r) !== host || !inCorner(s, r)))) continue;
              if (rim.size && ![[-1, 0], [-1, 1], [0, -1], [1, -1]].every(([a, b]) => host!.house.tiles.has(key(...wallOf(s, a, b))))) continue;
              // alone it shows the camera its door, not the walls it has for the wings
              if (rim.size) cost -= NOOK, ups.set(s, host!.house.up);
              else if (turn !== 2) continue;
            } else if (manners.sticks) {
              // half of them look for a neighbour, the others for room
              cost += hash(ask.seed, n, 92) < 0.55 ? (walls >= 2 ? -STICK : 0) : walls ? 1 : 0;
              // its open corner toward the camera
              if (k.gives === "work") cost += turn === 2 ? 1.5 : turn ? 0.6 : 0;
            } else if (rim.size) {
              const on = [...new Set([...rim].map((r) => hostAt.get(r)))], host = on[0];
              if (on.length > 1 || !host || [...rim].some((r) => /Head\d+$/.test(standing.tiles.get(r)?.name ?? ""))) continue;
              // its back against the wall, its passage into it; without one, any side but its door, flat and not by a corner
              if (manners.lean ? !joins(s, host.house.tiles) || [...rim].some((r) => !behind(s, r)) : [...rim].some((r) => doorsOf(s).includes(r)) || [...rim].filter((r) => around(r).some((b) => own.has(b))).length < 2) continue;
              cost += host.taken * 20 / host.house.cells.size - (manners.lean ?? 8);
              ups.set(s, host.house.up);
            }
            cost += larger(cells) + far * 0.7 + (Math.abs(l.u - MID.x) + Math.abs(l.v - MID.y)) * 0.12;
            cost += (facing <= 0 ? 1.4 : aside > facing * 1.2 ? 0.8 : 0) + (door === 1 || door === 2 ? 1.6 : 0);
            // low toward the camera, tall behind
            cost += k.tall * ((court.x - c.x) + (court.y - c.y)) * 0.075;
            if (manners.apart) cost += manners.apart * crowded(s);
            if (manners.open && turn === 0 && k.gives === "work") cost += manners.open;
            // alike apart
            if (manners.loose && k.age === 1 && k.gives === "beds") cost += near(s, stamps.filter((o) => KINDS[o.kind]?.gives === "beds")) * 2.2 + (facing <= 0 ? 2 : 0);
            cost += near(s, same) * 1.2;
            if (cells.some((p) => later.has(key(p.x, p.y)))) cost += CROWD;
            // the houses line up along the ways of the little squares and the wide ones
            if (doorsOf(s).slice(0, 2).some((d) => wide.has(d))) cost -= 2.5;
          }
          found.push({ s, cost });
        }
      }
    }
    const room = earth.room(pins()), spread = thing ? null : wayRoom();
    return cheapest(found, (s) => {
      const doors = doorsOf(s).slice(0, 2), best = room.best(cellsOf(s), hasDoor(s) ? doors.filter((k) => free(...spot(k))) : [], ups.get(s));
      if (!best) return null;
      s.up = best.up;
      // the ways are free, but no longer than the size of the quarter allows
      const over = spread ? spread(doors) : 0;
      return over === null ? null : best.cost + over;
    });
  }
  /** The sides of these cells against what stands, the small things apart. */
  function shared(cells: readonly Spot[], full: ReadonlyMap<string, string>, things: ReadonlySet<string>): number {
    const own = new Set(cells.map((p) => key(p.x, p.y)));
    return cells.flatMap((p) => around(key(p.x, p.y))).filter((b) => !own.has(b) && full.has(b) && !things.has(b) && b !== "0,0").length;
  }
  /** The best place of one more piece of a field: against what stands, or with a tile free all round (`alone`). */
  function placeField(kind: string, n: number, group: readonly Stamp[], alone: boolean): Stamp | null {
    const full = solids(), standing = shapeOf(stamps);
    const things = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const kept = new Set([...passed(standing), ...beforeHeads(standing), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
    const { box, larger } = bounds(full), found: Found[] = [], beside = openGround(full, things, kept, before ? -Infinity : 1);
    // what it is grown for, else the first piece of its order
    const hosts = stamps.filter((s) => s.kind === KINDS[kind].beside), close = new Set([...hosts, ...stamps.filter((s) => s.kind === kind)].flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))));
    const [x0, y0, x1, y1] = search(box);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const s: Stamp = { kind, x, y, turn: 0, look: "Lone", up: 0 }, cells = cellsOf(s), rim = new Set<string>();
        if (!cells.every((p) => { const by = beside(key(p.x, p.y)); by?.forEach((r) => rim.add(r)); return by; })) continue;
        const walls = shared(cells, full, things);
        if (alone ? rim.size : !walls) continue;
        const c = middle(s), l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
        let cost = larger(cells) + (alone ? 3 : 2) * hash(ask.seed, x, y, n, 93) + far * (alone ? 0.2 : 0.5);
        if (flag) cost += PULL * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
        // not too far from what it is grown for
        if (hosts.length) cost += 0.25 * Math.min(...hosts.map((h) => Math.hypot(middle(h).x - c.x, middle(h).y - c.y)));
        if (!alone) cost -= Math.min(walls, 3) * 0.7 + (cells.some((p) => around(key(p.x, p.y)).some((b) => close.has(b))) ? 2.5 : 0);
        // never one whole square after another: the outline stays broken
        else if (group.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 5)) cost += 2;
        found.push({ s, cost });
      }
    }
    const room = earth.room(pins());
    return cheapest(found, (s) => {
      const best = room.best(cellsOf(s), []);
      if (!best) return null;
      s.up = best.up;
      return best.cost;
    });
  }
  /**
   * One more unit of a house: a new one, three to five cells long, or a house of its roof that goes on: straight, round a
   * bend or with a wing from its side, as its plan says (`planOf`). A way through is its three rows and those it needs. A
   * head is its rows at a free end of a house of its roof; where none has room that shows it, it begins one with three rows of that roof.
   */
  function placeBody(kind: string, n: number): Stamp | null {
    const k = KINDS[kind], body = bodies[kind], full = solids(), standing = shapeOf(stamps), { own, line, tiles: now } = standing, all = housesOf(standing);
    const things = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const kept = new Set([...passed(standing), ...beforeHeads(standing), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
    const trades = new Map(manners.lean ? stamps.filter((s) => KINDS[s.kind]?.how === "lean").flatMap((s) => cellsOf(s).map((p) => [key(p.x, p.y), s] as const)) : []), leaning = new Map(all.flatMap((h) => leansOn(h).map((o) => [o, h] as const)));
    const grounds = new Map(all.map((h) => [h, growthOf(h)] as const));
    const { box, larger } = bounds(full), found: Found[] = [], ups = new Map<Stamp, number>(), mark = markOf(kind);
    /** The side the end of this line looks to. */
    const facingOf = (cells: readonly string[]) => around(cells[cells.length - 2]).indexOf(cells[cells.length - 1]);
    const beside = openGround(full, things, kept, before ? -Infinity : 1);
    /** The tiles of a house alone on this straight line. */
    const rect = (cells: readonly string[]) => {
      const along = spot(cells[1])[0] === spot(cells[0])[0];
      return cells.map(spot).flatMap(([x, y]) => [-1, 0, 1].map((j) => along ? key(x + j, y) : key(x, y + j)));
    };
    /** Weighs a unit with these cells of line. `onto`: the house it goes on; `arm`: the cells past its bend. */
    const weigh = (cells: readonly string[], onto?: House, arm = 0) => {
      // quickly: nothing stands where the line goes
      if (cells.some((c) => !now.has(c) && !beside(c))) return;
      const rows = body.head ?? 0, more = cells.map((k, i): Cell => ({ k, ...((body.passage ? i === (onto ? 1 : 3) : i >= cells.length - rows) ? mark : {}) }));
      // the house as it would be (what stands clear of it cannot change its tiles); one alone is three tiles about its line
      const house = new Map([...onto?.cells ?? []].map((c) => [c, line.get(c)!] as const));
      more.forEach(({ k: c, pass, head }, i) => house.set(c, { kind, unit: own.length, ...(pass ? { pass } : {}), ...(head ? { head: cells.length - 1 - i } : {}) }));
      const added = onto ? [...shapeBodies(house, bodies).tiles.keys()].filter((t) => !now.has(t)) : rect(cells), backs = new Set<Stamp>();
      // one tile free about it, but for the house it goes on and the trades that stand against it
      for (const t of added) {
        const by = beside(t);
        if (!by) return;
        for (const r of by) {
          if (onto?.tiles.has(r)) continue;
          const o = trades.get(r);
          if (!o || !behind(o, t)) return;
          backs.add(o);
        }
      }
      if (onto && !lineFits(new Map([...line, ...house]), cells)) return;
      const points = added.map(spot).map(([x, y]) => ({ x, y })), c = { x: points.reduce((a, p) => a + p.x, 0) / points.length, y: points.reduce((a, p) => a + p.y, 0) / points.length };
      const l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y)), start = spot(cells[0]);
      let cost = 0.35 * hash(ask.seed, ...start, n, cells.length) + 1.5 * hash(ask.seed, n, cells.length, 81), up = onto?.up;
      // a trade that still stands alone gets its wall
      for (const o of backs) {
        if (leaning.has(o) ? leaning.get(o) !== onto : !joins(o, { has: (t) => added.includes(t) || !!onto?.tiles.has(t) })) return;
        if (up !== undefined && up !== o.up) return;
        if (!leaning.has(o)) cost -= 6;
        up = o.up;
      }
      if (flag) cost += PULL * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
      for (const [h, later] of grounds) if (h !== onto && added.some((t) => later.has(t))) cost += CROWD;
      cost += larger(points) + far * 0.7 + (Math.abs(l.u - MID.x) + Math.abs(l.v - MID.y)) * 0.12;
      // low toward the camera, tall behind
      cost += k.tall * ((court.x - c.x) + (court.y - c.y)) * 0.075;
      // the houses line up along the ways of the little squares and the wide ones
      if (wide.size && added.some((t) => around(t).some((b) => wide.has(b)))) cost -= 4;
      // a head shows its front to the camera
      const shown = !!rows && ![1, 2].includes(facingOf(cells));
      if (rows && !shown) cost += FRONT;
      if (onto && rows) {
        // rather where the plan of the house has a wing, and not all on one house
        const { by } = onto.plan, next = shapeName(house), is = by.indexOf(next);
        cost += (next === onto.shape ? 0 : is < 0 ? (next === "X" ? 4 : 2) : -2) + 2.5 * onto.heads.size / rows + 0.8 * (cells.length - rows);
      } else if (rows) cost += NEW;
      else if (onto) {
        // rather a longer house than one more, and rather what its plan says; none grows for ever
        const { by, cells: most } = onto.plan, was = by.indexOf(onto.shape), next = shapeName(house), is = by.indexOf(next), size = house.size - onto.heads.size;
        cost += (is < 0 ? (next === "X" ? 6 : 3) : is > was ? -5 : is === by.length - 1 ? -1.5 : size < 6 ? 0 : size < 9 ? 3 : 7) - 5;
        if (arm && arm < 4 && by.length > 2 && is === 1) cost += 2;
        cost += Math.max(0, size - most) * 1.2;
      } else {
        if (all.some((h) => h.roof === body.roof && sizeOfHouse(h) < h.plan.cells - 2)) cost += 10;
        if (cells.length < 4) cost += 2.5;
        // long enough for a wing at once
        if (cells.length > 4 && planOf(all.length, deck).by.includes("T")) cost -= 2;
        if (!own.length && !big) cost += Math.max(0, OUT - far) * 2;
        // a house keeps ground past its gables, to go on
        const d = spot(cells[0])[0] === spot(cells[1])[0] ? 2 : 1;
        for (const [from, side] of [[cells[cells.length - 1], d], [cells[0], (d + 2) % 4]] as const) {
          const [x, y] = spot(from);
          for (let i = 2; i <= 5 && beside(key(x + SIDES[side][0] * i, y + SIDES[side][1] * i)); i++) cost -= 0.45;
        }
      }
      const s: Stamp = { kind, x: start[0], y: start[1], turn: 0, look: "Lone", up: 0, cells: points, line: more };
      if (up !== undefined) ups.set(s, up);
      found.push({ s, cost, shown });
    };
    const span = (x: number, y: number, d: number, from: number, long: number) => Array.from({ length: long }, (_, i) => key(x + SIDES[d][0] * (from + i), y + SIDES[d][1] * (from + i)));
    const [x0, y0, x1, y1] = search(box);
    const open = (each: (x: number, y: number) => void) => {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (beside(key(x, y))) each(x, y);
    };
    if (!body.head) open((x, y) => { for (const d of [1, 2]) for (const long of body.passage ? [7] : [3, 4, 5]) weigh(span(x, y, d, 0, long)); });
    for (const house of all) {
      if (house.roof !== body.roof) continue;
      // one gable stays free as long as the house may go on
      const gables = [...house.cells].filter((c) => !house.heads.has(c) && around(c).filter((t) => house.cells.has(t)).length === 1).length, last = gables < 2 && sizeOfHouse(house) < house.plan.cells;
      for (const c of house.cells) {
        if (house.heads.has(c)) continue;
        const open = around(c).flatMap((t, d) => house.cells.has(t) ? [d] : []), [x, y] = spot(c);
        if (open.length === 1) {
          const d = (open[0] + 2) % 4;
          if (body.head) {
            if (last) continue;
            for (const more of MORE) {
              weigh(span(x, y, d, 1, body.head + more), house);
              for (const p of [(d + 1) % 4, (d + 3) % 4]) weigh(span(x, y, p, 1, body.head + 1 + more), house), weigh(span(x + SIDES[d][0], y + SIDES[d][1], p, 0, body.head + 2 + more), house);
            }
            continue;
          }
          // after a gable that becomes a row of the house: the way through, one more row and the new gable
          if (body.passage) { weigh([...span(x, y, d, 1, 5)], house); continue; }
          for (const long of [2, 3, 4]) weigh(span(x, y, d, 1, long), house);
          for (const p of [(d + 1) % 4, (d + 3) % 4]) {
            for (const long of [3, 4, 5]) weigh(span(x + SIDES[d][0], y + SIDES[d][1], p, 0, long), house, long - 1);
            for (const long of [3, 4]) weigh(span(x, y, p, 1, long), house, long);
          }
        } else if (!body.passage && open.length === 2 && (open[0] + 2) % 4 === open[1]) {
          for (const p of [(open[0] + 1) % 4, (open[0] + 3) % 4]) for (const long of body.head ? MORE.map((more) => body.head! + 1 + more) : [3, 4]) weigh(span(x, y, p, 1, long), house);
        }
      }
    }
    // no house shows the head to the camera: one more may begin with it
    if (body.head && (tight || !found.some((f) => f.shown))) open((x, y) => { for (const d of [0, 1, 2, 3]) weigh(span(x, y, d, 0, 3 + body.head!)); });
    const room = earth.room(pins()), spread = wayRoom();
    return cheapest(found, (s) => {
      const best = room.best(s.cells!, [], ups.get(s));
      if (!best) return null;
      s.up = best.up;
      if (!spread) return best.cost;
      const added = new Set(s.cells!.map((p) => key(p.x, p.y))), over = spread([...added].flatMap(around).filter((b) => !added.has(b) && !full.has(b)));
      return over === null ? null : best.cost + over;
    });
  }
  /** Of the buildings that stand: 1 for each only one tile away, 0.6 for each near one right in line with this one. */
  function crowded(s: Stamp): number {
    const box = (o: Stamp) => { const c = cellsOf(o), xs = c.map((p) => p.x), ys = c.map((p) => p.y); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
    const [a0, a1, b0, b1] = box(s);
    return stamps.filter((o) => o !== side && !isThing(o) && !isField(o)).reduce((n, o) => {
      const [x0, x1, y0, y1] = box(o), gap = Math.max(x0 - a1, a0 - x1, y0 - b1, b0 - y1) - 1;
      return n + (gap < 2 ? 1 : 0) + (gap < 4 && (x0 === a0 || y0 === b0) ? 0.6 : 0);
    }, 0);
  }
  /** 1: beside one of these, 0: far from all. */
  function near(s: Stamp, all: readonly Stamp[]): number {
    const c = middle(s);
    return Math.max(0, ...all.map((o) => Math.max(0, 1 - Math.hypot(middle(o).x - c.x, middle(o).y - c.y) / 9)));
  }
  /** The next side of the ring to cover: never the front, those far from the camera first. */
  function coverSide(kind: string): Stamp[] | null {
    const had = new Set(stamps.filter((s) => KINDS[s.kind]?.how === "side").map((s) => key(s.x, s.y)));
    // the walk behind the start, then on its two sides, each run one way round
    const sides = [2, 1, 3].map((q) => {
      const run = q === 2 ? [...us].reverse().map((u) => at(u, v1 + 1)) : (q === 1 ? vs : [...vs].reverse()).map((v) => at(q === 1 ? u1 + 1 : u0 - 1, v));
      return { d: (front + q) % 4, cells: run };
    }).filter((s) => s.cells.slice(1, -1).some((p) => !had.has(key(p.x, p.y))));
    const best = sides.sort((a, b) => (SIDES[b.d][0] + SIDES[b.d][1]) - (SIDES[a.d][0] + SIDES[a.d][1]))[0];
    return best ? best.cells.filter((p) => !had.has(key(p.x, p.y))).map((p) => ({ kind, ...p, turn: (best.d + 1) % 2, look: "Lone", up: side!.up })) : null;
  }
  /** What a door costs for the way to it: nothing within the allowance of the size the quarter has. Null: past that of its full size. */
  function wayRoom(): ((doors: readonly string[]) => number | null) | null {
    if (!ask.ways) return null;
    const ground = reach();
    if (!ground) return null;
    const laid = (ask.from?.closed ?? []).filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1])).filter((k) => ground.has(k));
    // of streets and walks only what leads to the doors counts: the walks that close loops give way
    const must = streets && neededFor(new Set(laid), [...ring.keys(), ...lane], [...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : []), ...(bodyDoors(shapeOf(stamps), ground, pins()) ?? []).map((d) => d.door)]);
    const used = laid.filter((k) => !ring.has(k) && !lane.has(k) && !wide.has(k) && (!must || (must.has(k) && !reserved.has(k)))).length, steps = stepsFrom([...ring.keys(), ...lane, ...wide.keys(), ...laid], ground), { now, most } = ask.ways;
    return (doors) => {
      const more = Math.min(...doors.map((d) => steps.get(d) ?? Infinity));
      if (more === Infinity) return 0; // `reach` says whether somebody can come
      return more > FAR && used + more > most ? null : Math.max(0, used + more - now) * 0.5 * (more > 2 ? 1 : 0);
    };
  }

  // ================================================================ ways: the pieces they are laid with
  /** The steps to each cell of `ground` from the nearest of these. */
  function stepsFrom(start: Iterable<string>, ground: ReadonlyMap<string, string>): Map<string, number> {
    const steps = new Map([...start].map((k) => [k, 0]));
    for (const [k, n] of steps) for (const b of around(k)) if (!steps.has(b) && ground.has(b)) steps.set(b, n + 1);
    return steps;
  }
  /** Where the streets go or will go: nothing is built there. */
  function streetPlan(): Street[] {
    const full = solids();
    return planStreets({ seed: ask.seed, u0: u0 - 1, u1: u1 + 1, v0: v0 - 1, v1: v1 + 1, at, open: (p) => free(p.x, p.y) && local(p).v > 0 && !full.has(key(p.x, p.y)) });
  }
  /** The streets and walks among what stands now (streets.ts). */
  function network(doors: readonly string[], ground: ReadonlyMap<string, string>, through: ReadonlySet<string>) {
    const built = stamps.filter((s) => s !== side && KINDS[s.kind] && !["side", "thing"].includes(KINDS[s.kind].how ?? ""));
    return layStreets({
      seed: ask.seed,
      reach: ask.reach,
      ground: ground.keys(),
      built: built.flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))),
      court: ring.keys(),
      gate: lane,
      beside: gateSide,
      kept: [...wide.keys(), ...through],
      doors,
      before: (ask.from?.closed ?? []).filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1])),
      plan: planned,
      // a quarter more than the allowance: the walks round the houses are what gives way first
      most: 1.25 * (ask.ways?.now ?? Infinity),
    });
  }
  /** A worn way to a door: it wanders a little instead of turning square. None to a door far round the back. */
  function wind(g: { doors: string[]; age: number; far?: boolean }, ground: ReadonlyMap<string, string>, way: Map<string, number>): void {
    const cost = new Map([...way.keys()].map((k) => [k, 0])), back = new Map<string, string>(), todo = new Set(cost.keys()), goal = g.doors[0];
    while (todo.size) {
      let k = "", low = Infinity;
      for (const t of todo) if (cost.get(t)! < low) low = cost.get(t)!, k = t;
      todo.delete(k);
      if (k === goal) break;
      for (const n of around(k)) {
        if (!ground.has(n)) continue;
        // straight on costs a little more than a bend, so that a slant goes in small steps
        const b = back.get(k), on = b && spot(b)[0] + spot(n)[0] === 2 * spot(k)[0] && spot(b)[1] + spot(n)[1] === 2 * spot(k)[1];
        const c = low + 1 + (on ? 0.25 : 0) + 0.5 * hash(ask.seed, ...spot(n), 41);
        if (c < (cost.get(n) ?? Infinity)) cost.set(n, c), back.set(n, k), todo.add(n);
      }
    }
    const path: string[] = [];
    for (let k = goal; back.has(k); k = back.get(k)!) path.push(k);
    if (manners.everyDoor || g.far || path.length <= (manners.trails ? 18 : FAR)) for (const k of path) way.set(k, g.age);
  }
  /** A way toward the flag, over ground still free, for what grows next to stand along. */
  function spur(way: Map<string, number>, ground: ReadonlyMap<string, string>): void {
    const steps = stepsFrom(way.keys(), ground), far = (k: string) => Math.hypot(spot(k)[0] - flag!.x, spot(k)[1] - flag!.y);
    const most = Math.min(SPUR, (ask.ways?.now ?? Infinity) - [...way.keys()].filter((k) => !ring.has(k)).length);
    const nearest = Math.min(...[...way.keys()].map(far));
    const end = [...steps].filter(([k, n]) => n > 0 && n <= most && local({ x: spot(k)[0], y: spot(k)[1] }).v > first).map(([k, n]) => ({ k, worth: nearest - far(k) - n * 0.15 })).sort((a, b) => b.worth - a.worth)[0];
    if (end && end.worth >= NEARER) wind({ doors: [end.k], age, far: true }, ground, way);
  }
  /** Trails leave out what of the walk leads nowhere, about a court one crosses. About a core the walk is whole. */
  const trails = !!manners.trails && !streets && big;
  /** Ways that lead nowhere go: an end that is no door, no thing and not the way in. */
  function prune(way: Map<string, number>, goals: readonly { doors: string[] }[]): void {
    const keep = new Set([...goals.flatMap((g) => g.doors), ...lane, ...wide.keys(), ...(trails ? [] : ring.keys()), ...(manners.trails ? [] : stamps.filter(isThing).flatMap((s) => around(key(s.x, s.y))))]), square = new Set(trails ? stamps.filter((s) => s === side).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))) : []);
    for (const k of way.keys()) for (let e = k; e && !keep.has(e) && way.has(e) && (trails || !ring.has(e));) {
      const on = around(e).filter((n) => way.has(n) || square.has(n));
      if (on.length > 1) break;
      way.delete(e), e = on[0] ?? "";
    }
  }

  /**
   * A free piece of way (wayPieces.ts): a stretch made two tiles wide, or a little square with a way on each side.
   * What it paves is kept; the square holds a small thing or two, or plants. False: there is no room for one.
   */
  function addPiece(how: "wide" | "plaza", long: number, n: number, put: (t: Placed) => void): void {
    const ground = reach();
    if (!ground) return;
    const shut = ask.from?.closed ?? [], full = solids();
    const ways = new Set([...ring.keys(), ...lane, ...wide.keys(), ...shut.filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1]))].filter((k) => ground.has(k)));
    const upOf = new Map(shut.map((c, i) => [key(c[0], c[1]), ask.from?.relief?.[(ask.from?.grown.length ?? 0) + i] ?? 0]));
    for (const [k, v] of ups) upOf.set(k, v);
    const held = pins(), at0 = (k: string) => upOf.get(k) ?? 0, things0 = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const open = (k: string, from: string) => ground.has(k) && free(...spot(k)) && local({ x: spot(k)[0], y: spot(k)[1] }).v >= first && !full.has(k) && !wide.has(k) && !lane.has(k) && !ring.has(k) && !reserved.has(k) && (how === "plaza" || !ways.has(k)) && (earth.flat || earth.holds(held, k, at0(from), true));
    const piece = findPiece(how, {
      ways,
      along: (k, first) => !wide.has(k) && (earth.flat || (at0(k) === at0(first) && earth.holds(held, k, at0(first), true))),
      open,
      // a square must not cut the quarter in two
      keeps: (p) => how !== "plaza" || (() => {
        for (const k of p.strip) full.set(k, "+"), beds.add(k);
        const good = !!reach();
        for (const k of p.strip) full.delete(k), beds.delete(k);
        return good;
      })(),
      // between what stands and ground still free, near the court, away from the other pieces
      worth: (p, first) => {
        const c = middleOf([...p.strip, ...p.side]), [behind, ahead] = flanks(p);
        const built = (l: string[]) => l.filter((k) => [k, ...nextTo(k)].some((m) => full.has(m) && !things0.has(m))).length;
        const near = freshOf(p).some((k) => nextTo(k).some((m) => wide.has(m) && !p.stretch.includes(m)));
        // ground that was not paved yet is better: the piece adds something
        const fresh = freshOf(p).filter((k) => !ways.has(k)).length;
        return (how === "plaza" ? 1.2 * built(behind) - 0.6 * built(ahead) + 0.8 * fresh : p.side.length) - (near ? 3 : 0) - 0.15 * Math.hypot(c.x - court.x, c.y - court.y)
          // between a street and the front there is no room for houses along it
          - (how === "plaza" && reserved.size && ![...behind, ...ahead].some((k) => !reserved.has(k) && !ring.has(k) && local({ x: spot(k)[0], y: spot(k)[1] }).v > MID.y + 1) ? 4 : 0);
      },
    }, long, (...m) => hash(ask.seed, n, ...m));
    if (!piece) return;
    const up = at0(piece.stretch[0]);
    const lay = (k: string, paving: number) => {
      const [x, y] = spot(k);
      wide.set(k, paving), ups.set(k, up), put({ x, y, name: `Ground${paving}SingleA`, turn: 0 });
    };
    // the square: a thing or two where its age has some, else paving of an older one
    const thing = Object.keys(KINDS).filter((k) => KINDS[k].how === "thing" && /^thing\d/.test(k) && KINDS[k].age <= age).sort((a, b) => KINDS[b].age - KINDS[a].age)[0];
    const size = piece.strip.length, two = size > 3 && hash(ask.seed, n, 65) < 0.6;
    const posts = piece.planted || !thing ? [] : two ? [0, size - 1] : [Math.floor(size * hash(ask.seed, n, 66))];
    piece.strip.forEach((k, i) => {
      const [x, y] = spot(k);
      if (piece.planted) beds.add(k), ups.set(k, up), put({ x, y, name: `Plants${age}${LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))]}`, turn: Math.floor(4 * hash(ask.seed, x, y, 68)) });
      else if (posts.includes(i)) {
        const s: Stamp = { kind: thing, x, y, turn: 0, look: LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))], up };
        stamps.push(s), raise(s), tilesOf(s).forEach(put);
      } else lay(k, Math.max(1, age - 2));
    });
    for (const k of [...piece.stretch, ...piece.side, ...piece.link]) lay(k, age);
  }

  // ================================================================ the units asked for
  side = stamps.find((s) => s.kind === startKind)!;
  reshape();
  let planned: Street[] = streets ? streetPlan() : [];
  const reserved = new Set(streets ? [...planned.flat(2), ...gateSide] : []);
  const steps: { cell: GrowCell; unit: number }[] = [], done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  ask.units.forEach((unit, i) => {
    const put = (t: Placed) => { const cell = encode(t); kept.push(cell), steps.push({ cell, unit: i }); };
    if (unit.way) return addPiece(unit.way, unit.group ?? 1, done + i, put);
    const target = family.alias?.[unit.target] ?? unit.target, kind = KINDS[target];
    if (!kind || kind.age > age) return;
    const add = (s: Stamp) => {
      stamps.push(s), raise(s), tilesOf(s).forEach(put);
      if (s.line) reshape();
    };
    if (kind.how === "side") return (coverSide(target) ?? []).forEach(add);
    // a small decoration comes several at a time, a field too: as many as find a place, at least one
    const group: Stamp[] = [], [few, many] = kind.patch ?? [1, 1];
    for (let j = 0; j < (kind.how === "thing" ? unit.group ?? 1 : few + Math.floor((many - few + 1) * hash(ask.seed, done + i, 91))); j++) {
      let s = place(target, done + i, group);
      // no room left but where the streets would go: they give way, and the room kept before the heads
      if (!s && !j && (reserved.size || !tight)) reserved.clear(), tight = true, s = place(target, done + i, group);
      if (!s) break;
      group.push(s), add(s);
    }
    if (kind.with && group.length) {
      const against = kind.how === "field" ? new Set(group.flatMap(cellsOf).map((p) => key(p.x, p.y))) : undefined;
      const more = place(kind.with, done + i, [], against);
      if (more) add(more);
    }
  });
  if (ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // ================================================================ ways: what goes round what stands, laid anew each time
  // in: `stamps` (what stands), `shape` (the houses, their doors, their ways through), `from` (where one can walk), `fixed`
  // (levels nothing may change). Out: `closed` (tiles over what is kept) and the levels. Nothing below places a unit.
  const from = reach() ?? new Map<string, string>(), full = solids(), closed: Placed[] = [];
  const near0 = (k: string) => { const p = local({ x: spot(k)[0], y: spot(k)[1] }); return Math.min(Math.abs(p.u - MID.x), Math.abs(p.v - MID.y)) < 1; };
  const way = new Map<string, number>([...ring.keys(), ...lane].filter((k) => !trails || lane.has(k) || near0(k)).map((k) => [k, age]));
  const roofs = new Map(stamps.filter((s) => KINDS[s.kind]?.how === "side").map((s) => [key(s.x, s.y), s]));
  for (const [k, s] of roofs) {
    way.delete(k);
    const open = [0, 1, 2, 3].filter((d) => roofs.has(around(k)[d])), corner = open.find((d) => open.includes((d + 1) % 4));
    // Line goes along y; Turn at turn 0 goes on toward E and S
    if (corner !== undefined) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Turn`, turn: (corner + 3) % 4 });
    else if (open.length && open[0] % 2 !== s.turn % 2) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Lone`, turn: open[0] % 2 });
  }
  const fixed = pins(), shape = shapeOf(stamps);
  // the tiles of the fields, drawn by what goes on beside them
  for (const [kind, k] of Object.entries(KINDS)) {
    if (k.how !== "field") continue;
    const own = stamps.filter((s) => s.kind === kind).flatMap(cellsOf), on = new Set([...own, ...stamps.filter((s) => s.kind === k.beside).flatMap(cellsOf)].map((p) => key(p.x, p.y)));
    for (const { x, y } of own) {
      const t = fieldPlace((dx, dy) => on.has(key(x + dx, y + dy)));
      closed.push({ x, y, name: `${cap(kind)}Plot${t.i}`, turn: t.turn });
    }
  }
  for (const [k, paving] of wide) way.set(k, paving);
  const covered = (k: string) => roofs.has(k);
  const goals: { doors: string[]; age: number; far?: boolean }[] = [];
  for (const s of stamps) {
    const k = KINDS[s.kind];
    if (!k || s === side || ["side", "thing", "hall", "field"].includes(k.how ?? "")) continue;
    goals.push({ doors: doorsOf(s).slice(0, 2).filter((d) => from.has(d)).slice(0, 1), age: k.age });
  }
  // the houses laid tile by tile: their tiles over what is kept, a way to their doors and to both ends of a way through
  const through = new Set(shape.through);
  if (shape.own.length) {
    for (const [k, t] of shape.tiles) closed.push({ x: spot(k)[0], y: spot(k)[1], name: t.name, turn: t.turn });
    // one door of each house has its way however far
    const { own, line } = shape, doors = bodyDoors(shape, from, fixed) ?? [], served = houses(line).map((h) => new Set([...h].map((k) => line.get(k)!.unit)));
    for (const d of doors) {
      const i = served.findIndex((units) => units.has(own.indexOf(d.unit)));
      goals.push({ doors: [d.door], age: KINDS[d.unit.kind].age, ...(i >= 0 ? { far: true } : {}) });
      if (i >= 0) served.splice(i, 1);
    }
    for (const k of new Set(passed(shape))) goals.push({ doors: [k], age, far: true });
    // the tiles of a unit taken back that no house covers any more
    for (const [x, y, n] of kept) if (/^[A-Z][a-z]+\d?(Line|Head)[01267]$/.test(names[n]) && !full.has(key(x, y))) closed.push({ x, y, name: "Grass", turn: 0 });
  }
  // the ways, the near doors first, each from the nearest way there is
  goals.sort((a, b) => Math.hypot(spot(a.doors[0] ?? "0,0")[0] - court.x, spot(a.doors[0] ?? "0,0")[1] - court.y) - Math.hypot(spot(b.doors[0] ?? "0,0")[0] - court.x, spot(b.doors[0] ?? "0,0")[1] - court.y));
  if (streets) {
    if (!reserved.size) planned = streetPlan();
    const { streets: wideOnes, walks } = network(goals.flatMap((g) => g.doors.slice(0, 1)), from, through), ages = new Map(goals.map((g) => [g.doors[0], g.age]));
    for (const k of [...wideOnes, ...walks]) if (!roofs.has(k) && !through.has(k)) way.set(k, ages.get(k) ?? age);
  } else for (const g of goals) {
    if (!g.doors.length) continue;
    if (manners.winding) {
      wind(g, from, way);
      continue;
    }
    const back = new Map<string, string>([...way.keys(), ...roofs.keys()].map((k) => [k, ""]));
    for (const k of back.keys()) { if (g.doors.includes(k)) break; for (const n of around(k)) if (!back.has(n) && from.has(n)) back.set(n, k); }
    for (let k = g.doors[0]; k && !way.has(k) && !roofs.has(k); k = back.get(k) ?? "") way.set(k, g.age);
  }
  // a widened stretch the ways went away from is joined to them again
  const joinedUp = new Set<string>();
  for (const start of wide.keys()) {
    if (joinedUp.has(start)) continue;
    const stretch = new Set([start]);
    for (const k of stretch) for (const n of around(k)) if (wide.has(n)) stretch.add(n);
    for (const k of stretch) joinedUp.add(k);
    if ([...stretch].some((k) => way.has(k) || around(k).some((n) => way.has(n)))) continue;
    const near = [...stretch].find((k) => from.has(k));
    if (!near) continue;
    if (manners.winding) wind({ doors: [near], age, far: true }, from, way);
    else for (let k = near; k && !way.has(k) && !roofs.has(k); k = from.get(k) ?? "") way.set(k, age);
  }
  for (const [k, paving] of wide) way.set(k, paving);
  if (manners.winding && !streets) prune(way, goals);
  if (flag) spur(way, from);
  // a way widens here and there, by the doors and near the court
  if (manners.trails && !streets) {
    const doors = new Set(goals.flatMap((g) => g.doors)), laid = [...way.keys()].filter((k) => !lane.has(k));
    for (const k of laid) {
      const on = around(k).filter((n) => way.has(n));
      if (hash(ask.seed, ...spot(k), 51) > (doors.has(k) ? 0.75 : on.length > 2 ? 0.6 : 0.16)) continue;
      const beside = around(k).find((n) => from.has(n) && !way.has(n) && !full.has(n) && around(n).filter((b) => way.has(b)).length > 1) ?? "";
      if (beside) way.set(beside, way.get(k)!);
    }
  }
  const ageAt = (x: number, y: number) => {
    let best = age, d = Infinity;
    for (const s of stamps) if (KINDS[s.kind] && s !== side && !isThing(s)) for (const p of cellsOf(s)) { const e = Math.abs(p.x - x) + Math.abs(p.y - y); if (e < d) d = e, best = KINDS[s.kind].age; }
    return best;
  };
  // a gap between walls and ways is paved too; the way in goes on to the road
  const step = at(LANE_U, -1), out = key(step.x, step.y);
  if (!blocked.has(out) && !roads.has(out) && (!manners.trails || streets || around(out).some((n) => roads.has(n)))) way.set(out, age);
  const step2 = at(LANE_U - 1, -1), out2 = key(step2.x, step2.y);
  if (streets && way.has(out) && way.has(gateSide[0]) && free(step2.x, step2.y)) way.set(out2, age);
  const inner = new Set([...full.keys(), ...way.keys(), ...roofs.keys(), ...through]), can = (k: string) => free(...spot(k)) && local({ x: spot(k)[0], y: spot(k)[1] }).v >= first;
  if (!streets) for (const k of [...inner]) for (const n of around(k)) if (!inner.has(n) && can(n) && around(n).every((b) => inner.has(b))) way.set(n, ageAt(...spot(n))), inner.add(n);
  // the ground about it: one tile, what is shut in, and the trees a little farther
  const about = new Set<string>(), round = (k: string) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(spot(k)[0] + i, spot(k)[1] + j)));
  for (const k of inner) for (const n of round(k)) if (!inner.has(n) && can(n)) about.add(n);
  /** What the ground about it shuts in is ground too. */
  const shutIn = () => {
    const box = [...inner, ...about].map(spot), x0 = Math.min(...box.map((c) => c[0])) - 1, x1 = Math.max(...box.map((c) => c[0])) + 1, y0 = Math.min(...box.map((c) => c[1])) - 1, y1 = Math.max(...box.map((c) => c[1])) + 1, outside = new Set([key(x0, y0)]);
    for (const k of outside) for (const n of around(k)) { const [x, y] = spot(n); if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !inner.has(n) && !about.has(n)) outside.add(n); }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = key(x, y); if (!outside.has(k) && !inner.has(k) && can(k)) about.add(k); }
  };
  shutIn();
  // nothing grows on the walk to a thing
  const clear = new Set<string>(), trees: Spot[] = [], plants = new Map<string, string>(), pick = (k: string, n: number) => hash(ask.seed, ...spot(k), n);
  for (const s of stamps.filter(isThing)) {
    const by = around(key(s.x, s.y));
    if (!by.some((n) => way.has(n) || covered(n))) for (let k = by.find((n) => from.has(n)) ?? ""; k && !way.has(k) && !covered(k); k = from.get(k) ?? "") clear.add(k);
  }
  for (const k of new Set([...about].flatMap(round))) {
    const [x, y] = spot(k);
    if (clear.has(k) || !can(k) || round(k).some((n) => inner.has(n)) || pick(k, 31) > manners.trees || trees.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < 3)) continue;
    trees.push({ x, y }), about.add(k), plants.set(k, `Grove${LOOKS[Math.floor(3 * pick(k, 32))]}`);
  }
  if (streets) shutIn();
  for (const k of about) {
    if (plants.has(k) || clear.has(k) || !around(k).some((n) => inner.has(n)) || pick(k, 31) > 0.46) continue;
    plants.set(k, `Plants${ageAt(...spot(k))}${LOOKS[Math.floor(3 * pick(k, 32))]}`);
  }
  for (const k of about) {
    const [x, y] = spot(k), name = plants.get(k) ?? "Grass";
    closed.push({ x, y, name, turn: name.startsWith("P") ? Math.max(0, around(k).findIndex((n) => way.has(n))) : Math.floor(4 * pick(k, 33)) });
  }
  /** The ground of every tile: what is fixed, and between it as near the land as whole levels go. */
  function levels(): Levels {
    const tiles = new Set([...kept.map(([x, y]) => key(x, y)), ...closed.map((c) => key(c.x, c.y)), ...way.keys()]);
    const held = new Fixed();
    for (const [k, v] of fixed.all) if (tiles.has(k)) held.set(k, v);
    // the way in meets the road it comes to
    const road = tiles.has(out) && around(out).filter((k) => roads.has(k)).map((k) => earth.at(...spot(k))).find((v) => v !== undefined);
    if (typeof road === "number") {
      const want = [0, 1, -1, -2].map((d) => road + d).find((v) => earth.holds(held, out, v));
      if (want !== undefined && !held.all.has(out)) held.set(out, want);
    }
    return earth.lay(tiles, held.all, halves(new Set(way.keys())));
  }
  let ground = levels();
  if (!earth.flat) {
    // where the two halves of a way cannot be level, it is one tile wide
    const court0 = stamps.filter((s) => s === side && big).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)));
    const reached = () => {
      const on = new Set([...lane].slice(0, 1)), walk = new Set([...way.keys(), ...roofs.keys(), ...through, ...court0]);
      for (const k of on) for (const n of around(k)) if (walk.has(n)) on.add(n);
      return goals.filter((g) => g.doors.some((d) => on.has(d))).length;
    };
    /** Takes a tile of the way off, unless something needs it. */
    const narrow = (k: string): boolean => {
      if (fixed.all.has(k) || lane.has(k) || k === out) return false;
      const was = way.get(k)!, all = reached();
      way.delete(k);
      if (reached() < all) return way.set(k, was), false;
      return inner.delete(k), closed.push({ x: spot(k)[0], y: spot(k)[1], name: "Grass", turn: Math.floor(4 * pick(k, 33)) }), true;
    };
    // each tile that goes moves the ground about it: looked at again
    for (let again = 0, gone = true; again < 4 && gone; again++) {
      if (again) ground = levels();
      gone = false;
      for (const pair of halves(new Set(way.keys()))) {
        if (ground.get(pair[0]) === ground.get(pair[1]) || !pair.every((k) => way.has(k))) continue;
        // one of the two, else one of those beside them
        const beside = pair.flatMap((k) => around(k).filter((n) => way.has(n) && !pair.includes(n) && around(n).some((m) => way.has(m) && !pair.includes(m) && around(m).some((q) => q !== k && pair.includes(q)))));
        if ([...pair, ...beside].some(narrow)) gone = true;
      }
    }
    ground = levels();
  }
  const posts = new Set(stamps.filter(isThing).map((s) => key(s.x, s.y)));
  for (const [k, a] of way) {
    if (through.has(k)) continue;
    const [x, y] = spot(k), { shape, turn } = groundShape([0, 1, 2, 3].filter((d) => (k === out || k === out2) && d === front || inner.has(around(k)[d]) && !posts.has(around(k)[d])));
    closed.push({ x, y, name: `Ground${a}${shape}${LOOKS[Math.floor(3 * pick(k, 34))]}`, turn });
  }
  // what a unit taken back leaves broken is built again (shrink.ts): a head without its house, two houses that touch
  const broken = () => {
    const alone = shape.own.filter((s) => s.line![0].head && !around(s.line![0].k).some((n) => shape.line.has(n) && shape.line.get(n)!.head === undefined)).length;
    const houseAt = new Map(housesOf(shape).flatMap((h) => [...h.tiles].map((t) => [t, h] as const)));
    return alone + [...houseAt].filter(([t, h]) => around(t).some((n) => houseAt.has(n) && houseAt.get(n) !== h)).length;
  };
  const lost = ask.units.length ? 0 : broken();
  const shown = closed.map(encode);
  if (earth.flat) return { ok: true, names, grown: kept, closed: shown, steps, unresolved: lost, ...(!ask.from ? { gate: front } : {}) };
  const relief = [...kept, ...shown].map(([x, y]) => ground.get(key(x, y)) ?? 0);
  return { ok: true, names, grown: kept, closed: shown, steps, unresolved: lost, relief, ...(!ask.from ? { gate: front } : {}) };
}