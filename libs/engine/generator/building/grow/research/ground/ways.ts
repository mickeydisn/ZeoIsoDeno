/**
 * The ways, laid anew each time: they go round what stands and only read it. Streets and walks (streets.ts), or the
 * shortest way to each door, worn and winding for some. Pure: nothing here places a unit.
 */
import { standOf } from "../standing/stands.ts";
import { fieldPlace } from "../../../../voxelBuilding/kits/houses/blockCells.ts";
import type { Fixed } from "./earth.ts";
import { around, cap, hash, key, type Placed, spot } from "../researchTiles.ts";
import { Heap, layStreets, planStreets, type Street } from "./streets.ts";
import { point, type Site } from "../site.ts";
import { reach, stepsFrom } from "../standing/stand.ts";
import { bodyDoors, passed, pins, shapeOf, solids, tilesOf } from "../standing/standing.ts";
import { FAR, type Goal, LANE_U, NEARER, type Shaped, SPUR, type Stamp } from "../types.ts";

/** What goes round what stands, as `layWays` leaves it for close.ts. */
export interface Ways {
  /** Where one can walk, and from where. */
  from: Map<string, string>;
  full: Map<string, string>;
  /** Tiles over what is kept. */
  closed: Placed[];
  /** The paved tiles, with the age of their paving. */
  way: Map<string, number>;
  /** The sides of the walk that are covered. */
  roofs: Map<string, Stamp>;
  /** Levels nothing may change. */
  fixed: Fixed;
  shape: Shaped;
  through: Set<string>;
  goals: Goal[];
  /** Full ground: what stands, the ways. */
  inner: Set<string>;
  /** The way out of the gate, and its second tile. */
  out: string;
  out2: string;
  ageAt: (x: number, y: number) => number;
  /** May a tile about the quarter be used. */
  can: (k: string) => boolean;
}

/** Where the streets go or will go: nothing is built there. */
export function streetPlan(site: Site): Street[] {
  const { ask, u0, u1, v0, v1, at, free, local } = site;
  const full = solids(site);
  return planStreets({ seed: ask.seed, u0: u0 - 1, u1: u1 + 1, v0: v0 - 1, v1: v1 + 1, at, open: (p) => free(p.x, p.y) && local(p).v > 0 && !full.has(key(p.x, p.y)) });
}
/** The streets and walks among what stands now (streets.ts). */
function network(site: Site, doors: readonly string[], ground: ReadonlyMap<string, string>, through: ReadonlySet<string>) {
  const { stamps, KINDS, ask, cellsOf, ring, lane, gateSide, wide, names, planned } = site;
  const built = stamps.filter((s) => s !== site.side && KINDS[s.kind] && standOf(KINDS[s.kind]).built);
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
function wind({ ask, manners }: Site, g: Goal, ground: ReadonlyMap<string, string>, way: Map<string, number>): void {
  const cost = new Map([...way.keys()].map((k) => [k, 0])), back = new Map<string, string>(), goal = g.doors[0];
  // the ways there are in their order, then the nearest tile first
  const met = [...cost.keys()], starts = met.length, heap = new Heap();
  for (let n = 0;; n++) {
    const i = n < starts ? n : heap.pop();
    if (i < 0) break;
    const k = met[i], low = cost.get(k)!;
    if (n >= starts && heap.last > low) continue;
    if (k === goal) break;
    for (const n of around(k)) {
      if (!ground.has(n)) continue;
      // straight on costs a little more than a bend, so that a slant goes in small steps
      const b = back.get(k), on = b && spot(b)[0] + spot(n)[0] === 2 * spot(k)[0] && spot(b)[1] + spot(n)[1] === 2 * spot(k)[1];
      const c = low + 1 + (on ? 0.25 : 0) + 0.5 * hash(ask.seed, ...spot(n), 41);
      if (c < (cost.get(n) ?? Infinity)) cost.set(n, c), back.set(n, k), heap.push(met.push(n) - 1, c);
    }
  }
  const path: string[] = [];
  for (let k = goal; back.has(k); k = back.get(k)!) path.push(k);
  if (manners.everyDoor || g.far || path.length <= (manners.trails ? 18 : FAR)) for (const k of path) way.set(k, g.age);
}
/** A way toward the flag, over ground still free, for what grows next to stand along. */
function spur(site: Site, way: Map<string, number>, ground: ReadonlyMap<string, string>): void {
  const { flag, ask, ring, local, first, age } = site;
  const far = (k: string) => Math.hypot(spot(k)[0] - flag!.x, spot(k)[1] - flag!.y);
  const most = Math.min(SPUR, (ask.ways?.now ?? Infinity) - [...way.keys()].filter((k) => !ring.has(k)).length);
  const steps = stepsFrom(way.keys(), ground, most), nearest = Math.min(...[...way.keys()].map(far));
  const end = [...steps].filter(([k, n]) => n > 0 && n <= most && local(point(k)).v > first).map(([k, n]) => ({ k, worth: nearest - far(k) - n * 0.15 })).sort((a, b) => b.worth - a.worth)[0];
  if (end && end.worth >= NEARER) wind(site, { doors: [end.k], age, far: true }, ground, way);
}
/** Trails leave out what of the walk leads nowhere, about a court one crosses. About a core the walk is whole. */
const trailsOf = ({ manners, streets, big }: Site) => !!manners.trails && !streets && big;
/** Ways that lead nowhere go: an end that is no door, no thing and not the way in. */
function prune(site: Site, way: Map<string, number>, goals: readonly { doors: string[] }[]): void {
  const { lane, wide, ring, manners, stamps, isThing, cellsOf } = site, trails = trailsOf(site);
  const keep = new Set([...goals.flatMap((g) => g.doors), ...lane, ...wide.keys(), ...(trails ? [] : ring.keys()), ...(manners.trails ? [] : stamps.filter(isThing).flatMap((s) => around(key(s.x, s.y))))]), square = new Set(trails ? stamps.filter((s) => s === site.side).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))) : []);
  for (const k of way.keys()) for (let e = k; e && !keep.has(e) && way.has(e) && (trails || !ring.has(e));) {
    const on = around(e).filter((n) => way.has(n) || square.has(n));
    if (on.length > 1) break;
    way.delete(e), e = on[0] ?? "";
  }
}

/** The tiles of what stands that are drawn by what is beside them: the covered walk, the pieces on others, the fields. */
function drawStanding(site: Site, way: Map<string, number>, closed: Placed[]): Map<string, Stamp> {
  const { stamps, KINDS } = site;
  const roofs = new Map(stamps.filter((s) => standOf(KINDS[s.kind]).over).map((s) => [key(s.x, s.y), s]));
  for (const [k, s] of roofs) {
    way.delete(k);
    const open = [0, 1, 2, 3].filter((d) => roofs.has(around(k)[d])), corner = open.find((d) => open.includes((d + 1) % 4));
    // Line goes along y; Turn at turn 0 goes on toward E and S
    if (corner !== undefined) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Turn`, turn: (corner + 3) % 4 });
    else if (open.length && open[0] % 2 !== s.turn % 2) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Lone`, turn: open[0] % 2 });
  }
  return roofs;
}
function drawPieces(site: Site, closed: Placed[]): void {
  const { stamps, KINDS, cellsOf } = site;
  // of the pieces that stand on one tile the last of the kinds is seen: it is drawn with those under it
  const pieces = stamps.filter((s) => KINDS[s.kind]?.onto), rank = Object.keys(KINDS);
  for (const s of pieces) if (pieces.every((o) => o === s || o.x !== s.x || o.y !== s.y || rank.indexOf(o.kind) < rank.indexOf(s.kind))) closed.push(...tilesOf(site, s));
  // the tiles of the fields, drawn by what goes on beside them
  for (const [kind, k] of Object.entries(KINDS)) {
    if (k.how !== "field") continue;
    const own = stamps.filter((s) => s.kind === kind).flatMap(cellsOf), on = new Set([...own, ...stamps.filter((s) => s.kind === k.beside).flatMap(cellsOf)].map((p) => key(p.x, p.y)));
    for (const { x, y } of own) {
      const t = fieldPlace((dx, dy) => on.has(key(x + dx, y + dy)));
      closed.push({ x, y, name: `${cap(kind)}Plot${t.i}`, turn: t.turn });
    }
  }
}
/** What the ways lead to: the door of each building, and the houses laid tile by tile, whose tiles go over what is kept. */
function goalsOf(site: Site, from: ReadonlyMap<string, string>, full: ReadonlyMap<string, string>, fixed: Fixed, shape: Shaped, closed: Placed[]): Goal[] {
  const { stamps, KINDS, doorsOf, hasDoor, kept, names, age } = site;
  const goals: Goal[] = [];
  for (const s of stamps) {
    const k = KINDS[s.kind];
    if (!k || !hasDoor(s)) continue;
    goals.push({ doors: doorsOf(s).slice(0, 2).filter((d) => from.has(d)).slice(0, 1), age: k.age });
  }
  // the houses laid tile by tile: their tiles over what is kept, a way to their doors and to both ends of a way through
  if (shape.own.length) {
    for (const [k, t] of shape.tiles) closed.push({ x: spot(k)[0], y: spot(k)[1], name: t.name, turn: t.turn });
    // one door of each house has its way however far
    const { own, groups } = shape, doors = bodyDoors(site, shape, from, fixed) ?? [], served = [...groups];
    for (const d of doors) {
      const i = served.findIndex((units) => units.has(own.indexOf(d.unit)));
      goals.push({ doors: [d.door], age: KINDS[d.unit.kind].age, ...(i >= 0 ? { far: true } : {}) });
      if (i >= 0) served.splice(i, 1);
    }
    for (const k of new Set(passed(shape))) goals.push({ doors: [k], age, far: true });
    // the tiles of a unit taken back that no house covers any more
    for (const [x, y, n] of kept) if (/^[A-Z][a-z_]+\d?(Line|Head|Turn|Fork)[01267]$/.test(names[n]) && !full.has(key(x, y))) closed.push({ x, y, name: "Grass", turn: 0 });
  }
  return goals;
}
/** The ways to the goals: streets and walks, or the shortest way from the nearest way there is. */
function reachGoals(site: Site, goals: Goal[], from: ReadonlyMap<string, string>, through: ReadonlySet<string>, roofs: ReadonlyMap<string, Stamp>, way: Map<string, number>): void {
  const { court, streets, reserved, manners, age } = site;
  // the near doors first
  goals.sort((a, b) => Math.hypot(spot(a.doors[0] ?? "0,0")[0] - court.x, spot(a.doors[0] ?? "0,0")[1] - court.y) - Math.hypot(spot(b.doors[0] ?? "0,0")[0] - court.x, spot(b.doors[0] ?? "0,0")[1] - court.y));
  if (streets) {
    if (!reserved.size) site.planned = streetPlan(site);
    const { streets: wideOnes, walks } = network(site, goals.flatMap((g) => g.doors.slice(0, 1)), from, through), ages = new Map(goals.map((g) => [g.doors[0], g.age]));
    for (const k of [...wideOnes, ...walks]) if (!roofs.has(k) && !through.has(k)) way.set(k, ages.get(k) ?? age);
  } else for (const g of goals) {
    if (!g.doors.length) continue;
    if (manners.winding) {
      wind(site, g, from, way);
      continue;
    }
    const back = new Map<string, string>([...way.keys(), ...roofs.keys()].map((k) => [k, ""]));
    for (const k of back.keys()) { if (g.doors.includes(k)) break; for (const n of around(k)) if (!back.has(n) && from.has(n)) back.set(n, k); }
    for (let k = g.doors[0]; k && !way.has(k) && !roofs.has(k); k = back.get(k) ?? "") way.set(k, g.age);
  }
}
/** A widened stretch the ways went away from is joined to them again. */
function joinWide(site: Site, from: Map<string, string>, roofs: ReadonlyMap<string, Stamp>, way: Map<string, number>): void {
  const { wide, manners, age } = site;
  const joinedUp = new Set<string>();
  for (const start of wide.keys()) {
    if (joinedUp.has(start)) continue;
    const stretch = new Set([start]);
    for (const k of stretch) for (const n of around(k)) if (wide.has(n)) stretch.add(n);
    for (const k of stretch) joinedUp.add(k);
    if ([...stretch].some((k) => way.has(k) || around(k).some((n) => way.has(n)))) continue;
    const near = [...stretch].find((k) => from.has(k));
    if (!near) continue;
    if (manners.winding) wind(site, { doors: [near], age, far: true }, from, way);
    else for (let k = near; k && !way.has(k) && !roofs.has(k); k = from.get(k) ?? "") way.set(k, age);
  }
  for (const [k, paving] of wide) way.set(k, paving);
}
/** A way widens here and there, by the doors and near the court. */
function widenHere({ lane, ask }: Site, goals: readonly Goal[], from: ReadonlyMap<string, string>, full: ReadonlyMap<string, string>, way: Map<string, number>): void {
  const doors = new Set(goals.flatMap((g) => g.doors)), laid = [...way.keys()].filter((k) => !lane.has(k));
  for (const k of laid) {
    const on = around(k).filter((n) => way.has(n));
    if (hash(ask.seed, ...spot(k), 51) > (doors.has(k) ? 0.75 : on.length > 2 ? 0.6 : 0.16)) continue;
    const beside = around(k).find((n) => from.has(n) && !way.has(n) && !full.has(n) && around(n).filter((b) => way.has(b)).length > 1) ?? "";
    if (beside) way.set(beside, way.get(k)!);
  }
}

/**
 * In: `stamps` (what stands), `shape` (the houses, their doors, their ways through), `from` (where one can walk), `fixed`
 * (levels nothing may change). Out: `closed` (tiles over what is kept) and the ways. Nothing here places a unit.
 */
export function layWays(site: Site): Ways {
  const { age, ring, lane, local, MID, wide, stamps, KINDS, cellsOf, isThing, at, blocked, roads, manners, streets, gateSide, free, first, flag } = site;
  const from = reach(site) ?? new Map<string, string>(), full = solids(site), closed: Placed[] = [];
  const trails = trailsOf(site);
  const near0 = (k: string) => { const p = local(point(k)); return Math.min(Math.abs(p.u - MID.x), Math.abs(p.v - MID.y)) < 1; };
  const way = new Map<string, number>([...ring.keys(), ...lane].filter((k) => !trails || lane.has(k) || near0(k)).map((k) => [k, age]));
  const roofs = drawStanding(site, way, closed);
  const fixed = pins(site), shape = shapeOf(site, stamps);
  drawPieces(site, closed);
  for (const [k, paving] of wide) way.set(k, paving);
  const through = new Set(shape.through);
  const goals = goalsOf(site, from, full, fixed, shape, closed);
  reachGoals(site, goals, from, through, roofs, way);
  joinWide(site, from, roofs, way);
  if (manners.winding && !streets) prune(site, way, goals);
  if (flag) spur(site, way, from);
  if (manners.trails && !streets) widenHere(site, goals, from, full, way);
  const ages = new Set(stamps.filter((s) => KINDS[s.kind] && s !== site.side && !isThing(s)).map((s) => KINDS[s.kind].age));
  const ageAt = (x: number, y: number) => {
    if (ages.size < 2) return [...ages][0] ?? age;
    let best = age, d = Infinity;
    for (const s of stamps) if (KINDS[s.kind] && s !== site.side && !isThing(s)) for (const p of cellsOf(s)) { const e = Math.abs(p.x - x) + Math.abs(p.y - y); if (e < d) d = e, best = KINDS[s.kind].age; }
    return best;
  };
  // a gap between walls and ways is paved too; the way in goes on to the road
  const step = at(LANE_U, -1), out = key(step.x, step.y);
  if (!blocked.has(out) && !roads.has(out) && (!manners.trails || streets || around(out).some((n) => roads.has(n)))) way.set(out, age);
  const step2 = at(LANE_U - 1, -1), out2 = key(step2.x, step2.y);
  if (streets && way.has(out) && way.has(gateSide[0]) && free(step2.x, step2.y)) way.set(out2, age);
  const inner = new Set([...full.keys(), ...way.keys(), ...roofs.keys(), ...through]), can = (k: string) => free(...spot(k)) && local(point(k)).v >= first;
  if (!streets) for (const k of [...inner]) for (const n of around(k)) if (!inner.has(n) && can(n) && around(n).every((b) => inner.has(b))) way.set(n, ageAt(...spot(n))), inner.add(n);
  return { from, full, closed, way, roofs, fixed, shape, through, goals, inner, out, out2, ageAt, can };
}
