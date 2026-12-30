/**
 * Where one more unit of a house of halls stands (bodies.ts): the units it may be (`towerMoves`, `newHouses`, `goOn`), each
 * weighed by `weigh`, then the cheapest.
 */
import { type Body, type BodyTile, type Core, type Joint, jointAt, lineFits, planOf, shapeBodies, shapeName, shownKind } from "../standing/bodies.ts";
import type { SiteKind } from "../../quarters/siteKinds.ts";
import { around, hash, key, SIDES, type Spot, spot } from "../researchTiles.ts";
import { beforeHeads, bounds, cheapestOf, groundOf, laterOf, type Lie, openGround, search, sizeOfHouse, wayRoom, whereCost } from "./search.ts";
import { markOf, type Site } from "../site.ts";
import { standIn } from "../standing/stand.ts";
import { passed, thingCells } from "../standing/standing.ts";
import { ALONE, BEFORE, type Cell, CROWD, type Found, FRONT, HAS, HIDDEN, HIDES, type House, LAID, MORE, NEW, OUT, PULL, SIDE, type Stamp, WINGS } from "../types.ts";

/** One search for the place of a unit of a house. */
interface Hunt {
  site: Site;
  kind: string;
  n: number;
  k: SiteKind;
  body: Body;
  /** A tower rather makes a bend, or rather a crossing, in turn. */
  crossing: boolean;
  full: ReadonlyMap<string, string>;
  things: ReadonlySet<string>;
  own: readonly Stamp[];
  line: ReadonlyMap<string, Core>;
  /** The houses that stand, and by tile those that go on to it. */
  all: readonly House[];
  grounds: ReadonlyMap<string, readonly House[]>;
  /** The tiles of the halls: a line never goes over those of a slim house. */
  now: ReadonlyMap<string, BodyTile>;
  beside: (t: string) => readonly string[] | null;
  larger: (cells: readonly Spot[]) => number;
  mark: Omit<Cell, "k">;
  /** The towers there are: another one stands neither in front of them nor behind. */
  towers: readonly (readonly [number, number])[];
  found: Found[];
  ups: Map<Stamp, number>;
}

/**
 * One more unit of a house: a new one, three to five cells long, or a house of its roof that goes on: straight, round a
 * bend or with a wing from its side, as its plan says (`planOf`). A way through is its three rows and those it needs. A
 * head is its rows at a free end of a house of its roof; where none has room that shows it, it begins one with three rows of that roof.
 */
export function placeBody(site: Site, kind: string, n: number): Stamp | null {
  const { KINDS, ask, bodies, stamps, doorsOf, hasDoor, before } = site;
  // a tower rather makes a bend, or rather a crossing, in turn
  const crossing = hash(ask.seed, n, 83) < 0.5;
  const k = KINDS[kind], body = bodies[kind], { full, shape: standing, houses: all, room } = standIn(site), { own, line, tiles } = standing;
  const now = new Map([...tiles].filter(([, t]) => bodies[own[t.unit].kind]));
  const things = thingCells(site);
  const kept = new Set([...passed(standing), ...beforeHeads(site, standing), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
  // whose later ground each tile is
  const grounds = new Map<string, House[]>();
  for (const h of all) for (const t of groundOf(h)) grounds.get(t)?.push(h) ?? grounds.set(t, [h]);
  const { box, larger } = bounds(site, full);
  const beside = openGround(site, full, things, kept, before ? -Infinity : 1);
  const towers = body.tower ? [...line].flatMap(([k, c]) => c.tower ? [spot(k)] : []) : [];
  const hunt: Hunt = { site, kind, n, k, body, crossing, full, things, own, line, all, grounds, now, beside, larger, mark: markOf(bodies, kind), towers, found: [], ups: new Map() };
  // a house of its own has a tile free about each cell of its line
  const clear = (x: number, y: number) => beside(key(x, y))?.length === 0;
  for (const house of all) goOn(hunt, house);
  // a house of its own; `least`: what `shapeCost` and `weigh` take off at most
  const fresh = (half: number | undefined, lies: readonly Lie[], each: (x: number, y: number, lie: number) => void) => laterOf(site, search(site, box), k.tall, lies.map((l) => ({ ...l, least: l.least - (site.wide.size ? BY_WIDE : 0) })), (x, y, lie) => { if (clear(x, y)) each(x, y, lie); }, half);
  const straight = (half: number | undefined, runs: readonly (readonly [number, number])[], least: number) => fresh(half, runs.map(([d, long]) => ({ x: SIDES[d][0] * (long - 1) / 2, y: SIDES[d][1] * (long - 1) / 2, least })), (x, y, lie) => weigh(hunt, span(x, y, runs[lie][0], 0, runs[lie][1])));
  // no house shows the head to the camera: one more may begin with it
  const begins = !!body.head && (site.tight || !hunt.found.some((f) => f.shown));
  const later = (half?: number) => body.tower ? fresh(half, [{ x: 0, y: 0, off: 4.5, least: ALONE * all.length - 8 }], (x, y) => towerMoves(hunt, x, y))
    : !body.head ? straight(half, [1, 2].flatMap((d) => (body.passage ? [7] : [3, 4, 5]).map((long) => [d, long] as const)), -2 - 8 * GABLE)
    : begins ? straight(half, [0, 1, 2, 3].map((d) => [d, 3 + body.head!] as const), NEW)
    : undefined;
  const spread = wayRoom(site);
  return cheapestOf(site, hunt.found, (s) => {
    const best = room.best(s.cells!, [], hunt.ups.get(s));
    if (!best) return null;
    s.up = best.up;
    if (!spread) return best.cost;
    const added = new Set(s.cells!.map((p) => key(p.x, p.y))), over = spread([...added].flatMap(around).filter((b) => !added.has(b) && !full.has(b)));
    return over === null ? null : best.cost + over;
  }, later);
}
/** What a house is worth more beside a wide way; and for each tile kept free past its gables. */
const BY_WIDE = 4, GABLE = 0.45;
const span = (x: number, y: number, d: number, from: number, long: number) => Array.from({ length: long }, (_, i) => key(x + SIDES[d][0] * (from + i), y + SIDES[d][1] * (from + i)));
/** The side the end of this line looks to. */
const facingOf = (cells: readonly string[]) => around(cells[cells.length - 2]).indexOf(cells[cells.length - 1]);
/** The tiles of a house alone on this straight line. */
const rect = (cells: readonly string[]) => {
  const along = spot(cells[1])[0] === spot(cells[0])[0];
  return cells.map(spot).flatMap(([x, y]) => [-1, 0, 1].map((j) => along ? key(x + j, y) : key(x, y + j)));
};

/** The houses a tower begins: a bend, a crossing: three cells of line, the joint, then the wings. */
function towerMoves(hunt: Hunt, x: number, y: number): void {
  const { body, beside } = hunt;
  for (const d of [0, 1, 2, 3]) for (const p of [(d + 1) % 4, (d + 3) % 4]) {
    const mid = [x + SIDES[d][0] * 3, y + SIDES[d][1] * 3] as const;
    if (beside(key(...mid))?.length !== 0) continue;
    if (body.joint !== "Fork") weigh(hunt, [...span(x, y, d, 0, 4), ...span(...mid, p, 1, 2)], undefined, 0, 3);
    if (body.joint !== "Turn" && d < 2) weigh(hunt, [...span(x, y, d, 0, 6), ...span(...mid, p, 1, 2)], undefined, 0, 3);
  }
}
/** The units this house may go on with. */
function goOn(hunt: Hunt, house: House): void {
  const { body } = hunt;
  if (body.tower ? !body.tower.includes(house.roof) : house.roof !== body.roof) return;
  // one gable stays free as long as the house may go on
  const gables = [...house.cells].filter((c) => !house.heads.has(c) && around(c).filter((t) => house.cells.has(t)).length === 1).length, last = gables < 2 && sizeOfHouse(house) < house.plan.cells;
  for (const c of house.cells) {
    if (house.heads.has(c)) continue;
    const open = around(c).flatMap((t, d) => house.cells.has(t) ? [d] : []);
    if (body.tower) towerOn(hunt, house, c, open);
    else if (open.length === 1) pastGable(hunt, house, c, (open[0] + 2) % 4, last);
    else if (!body.passage && open.length === 2 && (open[0] + 2) % 4 === open[1]) {
      const [x, y] = spot(c);
      for (const p of [(open[0] + 1) % 4, (open[0] + 3) % 4]) for (const long of body.head ? MORE.map((more) => body.head! + 1 + more) : [3, 4]) weigh(hunt, span(x, y, p, 1, long), house);
    }
  }
}
/** A tower at or from the cell `c` of a house; `open`: the sides where the line goes on. */
function towerOn(hunt: Hunt, house: House, c: string, open: readonly number[]): void {
  const { body, line } = hunt, [x, y] = spot(c);
  if (line.get(c)!.pass || line.get(c)!.tower) return;
  const has = jointAt(house.cells, c), d = (open[0] + 2) % 4, may = (joint: Joint) => (body.joint ?? joint) === joint;
  if (has) {
    if (may(has)) take(hunt, c, house);
    return;
  }
  for (const p of [(d + 1) % 4, (d + 3) % 4]) for (const long of WINGS) {
    if (may(open.length === 1 ? "Turn" : "Fork")) weigh(hunt, span(x, y, p, 1, long), house);
    if (open.length > 1) continue;
    for (let on = 1; on <= 4; on++) {
      const [i, j] = [x + SIDES[d][0] * on, y + SIDES[d][1] * on];
      if (may("Turn")) weigh(hunt, [...span(x, y, d, 1, on), ...span(i, j, p, 1, long)], house, 0, on - 1);
      // past the gable the house goes on two cells more, and the wing leaves from its side
      if (may("Fork")) weigh(hunt, [...span(x, y, d, 1, on + 2), ...span(i, j, p, 1, long)], house, 0, on - 1);
    }
  }
}
/** What goes on past the gable at `c`, toward `d`; `last`: it is the free one. */
function pastGable(hunt: Hunt, house: House, c: string, d: number, last: boolean): void {
  const { body } = hunt, [x, y] = spot(c);
  if (body.head) {
    // past the gable the house goes on two cells more, and the wing leaves from its side
    if (body.side) for (const on of [1, 2, 3]) for (const p of [(d + 1) % 4, (d + 3) % 4]) weigh(hunt, [...span(x, y, d, 1, on + 2), ...span(x + SIDES[d][0] * on, y + SIDES[d][1] * on, p, 1, body.head + 1)], house);
    if (last) return;
    for (const more of MORE) {
      weigh(hunt, span(x, y, d, 1, body.head + more), house);
      for (const p of [(d + 1) % 4, (d + 3) % 4]) weigh(hunt, span(x, y, p, 1, body.head + 1 + more), house), weigh(hunt, span(x + SIDES[d][0], y + SIDES[d][1], p, 0, body.head + 2 + more), house);
    }
    return;
  }
  // after a gable that becomes a row of the house: the way through, one more row and the new gable
  if (body.passage) { weigh(hunt, [...span(x, y, d, 1, 5)], house); return; }
  for (const long of [2, 3, 4]) weigh(hunt, span(x, y, d, 1, long), house);
  for (const p of [(d + 1) % 4, (d + 3) % 4]) {
    for (const long of [3, 4, 5]) weigh(hunt, span(x + SIDES[d][0], y + SIDES[d][1], p, 0, long), house, long - 1);
    for (const long of [3, 4]) weigh(hunt, span(x, y, p, 1, long), house, long);
  }
}

/** Weighs a unit with these cells of line. `onto`: the house it goes on; `arm`: the cells past its bend. */
function weigh(hunt: Hunt, cells: readonly string[], onto?: House, arm = 0, joint = -1): void {
  const { site, kind, n, k, body, own, line, grounds, now, beside, larger, mark } = hunt;
  const { ask, bodies, MID, local, wide } = site;
  // quickly: nothing stands where the line goes
  if (onto ? cells.some((c) => !now.has(c) && !beside(c)) : cells.some((c) => beside(c)?.length !== 0)) return;
  const rows = body.head ?? 0, more = cells.map((k, i): Cell => ({ k, ...((body.tower ? i === joint : body.passage ? i === (onto ? 1 : 3) : i >= cells.length - rows) ? mark : {}) }));
  // the house as it would be (what stands clear of it cannot change its tiles); one alone is three tiles about its line, and nobody asks for more
  const house = new Map([...onto?.cells ?? []].map((c) => [c, line.get(c)!] as const));
  const host = onto ? shownKind(line.get(around(cells[0]).find((c) => onto.cells.has(c))!)!.kind, bodies) : body.roof;
  if (onto || body.tower) more.forEach(({ k: c, pass, head }, i) => house.set(c, { kind: body.tower ? host : kind, unit: own.length, ...(pass ? { pass } : {}), ...(head ? { head: cells.length - 1 - i } : {}) }));
  const added = onto || body.tower ? [...shapeBodies(house, bodies).tiles.keys()].filter((t) => !now.has(t)) : rect(cells);
  // one tile free about it, but for the house it goes on
  for (const t of added) {
    const by = beside(t);
    if (!by) return;
    for (const r of by) if (!onto?.tiles.has(r)) return;
  }
  if (onto && !lineFits({ has: (c) => house.has(c) || line.has(c), get: (c) => house.get(c) ?? line.get(c) }, cells)) return;
  const points = added.map(spot).map(([x, y]) => ({ x, y })), c = { x: points.reduce((a, p) => a + p.x, 0) / points.length, y: points.reduce((a, p) => a + p.y, 0) / points.length };
  const l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y)), start = spot(cells[0]);
  let cost = 0.35 * hash(ask.seed, ...start, n, cells.length) + 1.5 * hash(ask.seed, n, cells.length, 81);
  const up = onto?.up;
  for (const _ of new Set(added.flatMap((t) => grounds.get(t) ?? []).filter((h) => h !== onto))) cost += CROWD;
  cost += larger(points) + whereCost(site, c, k.tall);
  // the houses line up along the ways of the little squares and the wide ones
  if (wide.size && added.some((t) => around(t).some((b) => wide.has(b)))) cost -= BY_WIDE;
  // a head shows its front to the camera
  const shown = !!rows && ![1, 2].includes(facingOf(cells));
  if (rows && !shown) cost += FRONT;
  cost = shapeCost(hunt, cost, { cells, added, house, onto, arm, joint, rows, shown, far });
  const s: Stamp = { kind, x: start[0], y: start[1], turn: 0, look: "Lone", up: 0, cells: points, line: more };
  if (up !== undefined) hunt.ups.set(s, up);
  hunt.found.push({ s, cost, shown });
}
/** A unit as `weigh` has it: the house it would make. */
interface Move {
  cells: readonly string[];
  added: readonly string[];
  house: ReadonlyMap<string, Core>;
  onto?: House;
  arm: number;
  joint: number;
  rows: number;
  shown: boolean;
  far: number;
}
/** `cost` with what the shape of the house it makes adds. */
function shapeCost(hunt: Hunt, cost: number, { cells, added, house, onto, arm, joint, rows, shown, far }: Move): number {
  const { site, body, all, own, beside } = hunt, { big, deck } = site;
  if (body.tower && onto) {
    // it is the bend or the crossing by turns, rather in the shape the house aims at; not two on one house
    const next = shapeName(house), rises = joint < 0 ? around(cells[0]).find((c) => onto.cells.has(c))! : cells[joint];
    cost += towerCost(hunt, rises, house, onto) + (onto.plan.by.includes(next) ? -3 : next === "X" ? 2 : 0) + LAID * added.length;
  } else if (body.tower) {
    // a house of its own only where no house can hold it
    cost += ALONE * all.length + towerCost(hunt, cells[joint], house);
  } else if (onto && rows) {
    // rather where the plan of the house has a wing, and not all on one house
    const { by } = onto.plan, next = shapeName(house), is = by.indexOf(next);
    cost += (next === onto.shape ? 0 : is < 0 ? (next === "X" ? 4 : 2) : -2) + 2.5 * onto.heads.size / rows + 0.8 * (cells.length - rows) - (body.side && shown && [around(cells[0]).find((c) => onto.cells.has(c))!, ...cells].some((c) => jointAt(house, c) === "Fork") ? SIDE : 0);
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
      for (let i = 2; i <= 5 && beside(key(x + SIDES[side][0] * i, y + SIDES[side][1] * i)); i++) cost -= GABLE;
    }
  }
  return cost;
}
/** How well a tower stands at this joint of a house: the bend or the crossing by turns, seen by the camera, not two on one house. */
function towerCost({ body, crossing, full, things, line, towers }: Hunt, k: string, house: ReadonlyMap<string, Core>, onto?: House): number {
  const [x, y] = spot(k), open = around(k).flatMap((t, d) => house.has(t) ? [d] : []), turn = open.length < 3;
  const before = [2, 3, 4, 5].filter((i) => { const t = key(x - i, y - i); return full.has(t) && !things.has(t) && !onto?.tiles.has(t); }).length;
  return (!body.joint && turn !== crossing ? -8 : 0) + (turn ? HIDDEN : 0.5) * open.filter((d) => d === 0 || d === 3).length + BEFORE * before + HIDES * towers.filter(([i, j]) => Math.abs(i - x - (j - y)) < 3 && Math.abs(i - x + (j - y)) < 14).length + (onto ? 6 * [...onto.cells].filter((c) => line.get(c)!.tower).length : 0);
}
/** The tower takes a joint its house already has. */
function take(hunt: Hunt, k: string, house: House): void {
  const { site, kind, n, line, mark } = hunt, { ask, MID, court, flag, local } = site;
  const [x, y] = spot(k), c = { x, y }, l = local(c);
  let cost = towerCost(hunt, k, new Map([...house.cells].map((c) => [c, line.get(c)!])), house) - HAS + 0.35 * hash(ask.seed, x, y, n) + 0.35 * Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
  if (flag) cost += PULL * (Math.hypot(x - flag.x, y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
  const s: Stamp = { kind, ...c, turn: 0, look: "Lone", up: house.up, cells: [c], line: [{ k, ...mark }] };
  hunt.ups.set(s, house.up), hunt.found.push({ s, cost });
}
