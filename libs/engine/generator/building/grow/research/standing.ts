/** What stands: its tiles, its houses and their doors, the levels that are held, where somebody can walk. Pure. */
import { landIndex, landSide } from "../../../../game/quarterHeights.ts";
import { standOf } from "./stands.ts";
import { type BodyTile, type Core, houses, planOf, shapeBodies, shapeName, shownKind } from "./bodies.ts";
import { Fixed } from "./earth.ts";
import { shapeSlim, type SlimCell, slimHouses } from "./slim.ts";
import { around, cap, key, type Placed, spot } from "./researchTiles.ts";
import { point, type Site, unitsAt } from "./site.ts";
import type { House, HouseDoor, Shaped, Stamp } from "./types.ts";

export const slimCells = (own: readonly Stamp[]): SlimCell[] => own.flatMap((s, unit) => s.cells!.map((p) => ({ x: p.x, y: p.y, kind: s.kind, unit })));
/** The centre lines of these units: a cell belongs to the first that has it. */
function lineOf(site: Site, all: readonly Stamp[]): Map<string, Core> {
  const { bodies } = site, out = new Map<string, Core>();
  all.forEach((s, unit) => {
    if (!s.line) return;
    // a tower is laid with the rows of the house it goes on
    const { tower, roof } = bodies[s.kind], host = tower && s.line.flatMap(({ k }) => out.has(k) ? [k] : around(k).filter((n) => out.has(n)))[0], kind = tower ? host ? shownKind(out.get(host)!.kind, bodies) : roof : s.kind;
    s.line.forEach(({ k, pass, head, tower }, i, l) => { if (out.has(k) && tower) out.set(k, { ...out.get(k)!, tower: s.kind, by: unit }); else if (!out.has(k)) out.set(k, { kind, unit, ...(pass ? { pass } : {}), ...(head ? { head: l.length - 1 - i } : {}), ...(tower ? { tower: s.kind } : {}) }); });
    if (host && !s.line.some((l) => l.tower)) out.set(host, { ...out.get(host)!, tower: s.kind });
  });
  return out;
}
/** The tiles of a new unit as they are kept: those of its line first, the first of all marked 0. Those its house has are not laid again. */
function unitTiles(site: Site, s: Stamp): Placed[] {
  const { bodies } = site;
  const own = new Set(s.cells!.map((p) => key(p.x, p.y))), of = new Map(s.line!.filter((l) => own.has(l.k)).map((l, i) => [l.k, l.pass || l.head || l.tower ? (i ? 2 : 7) : i ? 1 : 0]));
  const all = [...new Set([...of.keys(), ...own])];
  return all.map((k) => ({ x: spot(k)[0], y: spot(k)[1], name: `${cap(s.kind)}${bodies[s.kind].head ? "Head" : bodies[s.kind].tower ? bodies[s.kind].joint ?? "Turn" : "Line"}${of.get(k) ?? 6}`, turn: 0 }));
}
export function tilesOf(site: Site, s: Stamp): Placed[] {
  if (s.line) return unitTiles(site, s);
  if (s.cells) return s.cells.map((p, i) => ({ ...p, name: `${cap(s.kind)}${i ? "Line" : "Head0"}`, turn: 0 }));
  const c = site.cellsOf(s);
  return c.map((p, i) => ({ ...p, name: `${cap(s.kind)}${s.look}${c.length > 1 ? i : ""}`, turn: s.turn }));
}
export function raise(site: Site, s: Stamp): void {
  for (const p of site.cellsOf(s)) site.ups.set(key(p.x, p.y), s.up);
}
/** Gives each unit of a body the tiles it now has; what a unit taken back leaves uncovered is bare. */
export function reshape(site: Site): void {
  const own = site.stamps.filter(site.isBody);
  if (!own.length) return;
  const { tiles } = shapeBodies(lineOf(site, own), site.bodies);
  for (const s of own) s.cells = [];
  for (const [k, t] of tiles) own[t.unit].cells!.push(point(k));
  for (const s of own) raise(site, s);
}
/**
 * The houses of these units as they would be, and the tiles of their ways through: the halls (bodies.ts) and the houses
 * two tiles wide (slim.ts) stand side by side. `own`: the units of the halls first, then those of the slim houses.
 */
export function shapeOf(site: Site, all: readonly Stamp[]): Shaped {
  const { bodies } = site;
  const own = all.filter(site.isBody), line = lineOf(site, own), body = shapeBodies(line, bodies);
  const through = [...body.tiles].filter(([, t]) => bodies[own[t.unit].kind].passage && /Line[345]$/.test(t.name) && bodies[t.name.slice(0, t.name.indexOf("Line")).toLowerCase()]?.passage).map(([k]) => k);
  const slim = all.filter(site.isSlim), cells = slimCells(slim), made = shapeSlim(cells), n = own.length;
  return {
    own: [...own, ...slim],
    line,
    tiles: new Map([...body.tiles, ...made.tiles.map((t): [string, BodyTile] => [key(t.x, t.y), { name: t.name, turn: t.turn, unit: t.unit + n }])]),
    doors: [...body.doors, ...made.doors.map((d): HouseDoor => ({ ...d, unit: d.unit + n, slim: true }))],
    through,
    groups: [...houses(line).map((h) => new Set([...h].flatMap((k) => unitsAt(line.get(k)!)))), ...slimHouses(cells).map((h) => new Set(h.map((c) => c.unit + n)))],
  };
}
/** The ground just past each end of the ways through: nothing is built there. */
export const passed = ({ tiles, through }: Shaped): string[] => through.flatMap((k) => around(k).filter((n) => !tiles.has(n)));
/** The houses that stand. */
export function housesOf(site: Site, { own, line, tiles }: Shaped): House[] {
  const { bodies, deck } = site;
  const at = new Map<Stamp, House>(), out = houses(line).map((cells, i): House => {
    const units = [...new Set([...cells].flatMap((c) => unitsAt(line.get(c)!)).map((unit) => own[unit]))], first = own.find((s) => units.includes(s))!;
    const house: House = { cells, tiles: new Set(), heads: new Set([...cells].filter((c) => line.get(c)!.head !== undefined)), units, roof: bodies[first.kind].roof, up: first.up, shape: shapeName(cells), plan: planOf(i, deck) };
    for (const s of units) at.set(s, house);
    return house;
  });
  for (const [k, t] of tiles) at.get(own[t.unit])?.tiles.add(k);
  return out;
}
/** The levels nothing may change any more: what stands, the tiles before the doors that never move, the walk round the court. */
export function pins(site: Site, more: readonly Stamp[] = []): Fixed {
  const { earth, ring, stamps, hasDoor, doorsOf, free, ups, cellsOf } = site;
  const out = new Fixed();
  if (earth.flat) return out;
  const yard = site.side?.up ?? 0;
  for (const k of ring.keys()) out.set(k, yard, true);
  for (const s of [...stamps, ...more]) if (hasDoor(s)) for (const k of doorsOf(s).slice(0, 2)) if (free(...spot(k))) out.set(k, s.up, true);
  for (const [k, v] of ups) out.set(k, v);
  for (const s of more) for (const p of cellsOf(s)) out.set(key(p.x, p.y), s.up);
  return out;
}
/**
 * The doors drawn on the houses that somebody can come to, those the camera sees first, at least one for each house; each
 * is held at the level of its house in `fixed`. Null: a house has none.
 */
export function bodyDoors(site: Site, { own, tiles, doors, groups }: Shaped, from: { has(k: string): boolean }, fixed: Fixed): { door: string; unit: Stamp }[] | null {
  const { court, earth } = site;
  const out: { door: string; unit: Stamp }[] = [], solid = solids(site), has = new Set<number>();
  if (!own.length) return out;
  const rank = (d: (typeof doors)[number]) => (d.seen ? 0 : 3) + Math.hypot(spot(d.front)[0] - court.x, spot(d.front)[1] - court.y);
  for (const d of [...doors].sort((a, b) => rank(a) - rank(b))) {
    const s = own[d.unit];
    if (!from.has(d.front) || tiles.has(d.front) || solid.has(d.front) || !earth.holds(fixed, d.front, s.up, true)) continue;
    has.add(d.unit), fixed.set(d.front, s.up, true), out.push({ door: d.front, unit: s });
  }
  return groups.every((h) => [...h].some((unit) => has.has(unit))) ? out : null;
}
/** The tiles taken, and by what. */
export function solids(site: Site): Map<string, string> {
  const { beds, stamps, KINDS, cellsOf } = site;
  return new Map([["0,0", ""], ...[...beds].map((k) => [k, "bed"] as [string, string]), ...stamps.filter((s) => !standOf(KINDS[s.kind]).over).flatMap((s, i) => cellsOf(s).map((p) => [key(p.x, p.y), `${s.kind} ${i}`] as [string, string]))]);
}
/** The tiles of the small things and of the planted squares. */
export function thingCells(site: Site): Set<string> {
  return new Set([...site.beds, ...site.stamps.filter(site.isThing).flatMap((s) => site.cellsOf(s).map((p) => key(p.x, p.y)))]);
}
/** The land of a run as a grid, one tile more than its reach all round: where one may walk at all, and the key of each tile. Nothing changes it. */
interface Land {
  side: number;
  dry: Uint8Array;
  names: string[];
}
const lands = new WeakMap<Site, Land>();
function landOf(site: Site): Land {
  let land = lands.get(site);
  if (!land) {
    const { ask, free, local, first } = site, side = landSide(ask.reach), dry = new Uint8Array(side * side), names: string[] = [];
    for (let i = 0; i < side * side; i++) {
      const x = i % side - ask.reach - 1, y = Math.floor(i / side) - ask.reach - 1;
      names.push(key(x, y)), dry[i] = +(free(x, y) && local({ x, y }).v >= first);
    }
    lands.set(site, land = { side, dry, names });
  }
  return land;
}
/** The ground walked to: the tiles in the order the walk comes to them, and from which each. */
interface Walk {
  has(k: string): boolean;
  order: number[];
  from: Int32Array;
}
/** The walk from the gate once `more` stand too; null: something is shut in. */
function walkOf(site: Site, more: readonly Stamp[]): Walk | null {
  const { stamps, cellsOf, lane, KINDS, doorsOf, ring, wide, ask } = site, { side, dry } = landOf(site);
  const all = [...stamps, ...more], full = solids(site), shape = shapeOf(site, all);
  for (const s of more) for (const p of cellsOf(s)) full.set(key(p.x, p.y), "+");
  for (const k of shape.through) full.delete(k);
  const inside = ([x, y]: readonly number[]) => Math.max(Math.abs(x), Math.abs(y)) <= ask.reach + 1, at = (k: string) => landIndex(ask.reach, ...spot(k));
  // -2: nobody came there, -1: the start
  const from = new Int32Array(side * side).fill(-2), open = dry.slice(), start = [...lane][0], order = full.has(start) ? [] : [at(start)], beside = [-side, 1, side, -1];
  for (const k of full.keys()) if (inside(spot(k))) open[at(k)] = 0;
  for (const i of order) from[i] = -1;
  for (const i of order) for (const d of beside) if (open[i + d] && from[i + d] === -2) from[i + d] = i, order.push(i + d);
  const seen = (k: string) => inside(spot(k)) && from[at(k)] !== -2;
  for (const s of all) {
    // (a hall that is no unit of a house is a module of an old save: it stands, and nothing more)
    const { touch } = standOf(KINDS[s.kind]);
    if (!touch || s === site.side || KINDS[s.kind]?.onto) continue;
    if (!(touch === "side" ? cellsOf(s).flatMap((p) => around(key(p.x, p.y))) : doorsOf(s).slice(0, 2)).some(seen)) return null;
  }
  if (![...ring.keys(), ...lane, ...wide.keys(), ...passed(shape)].every(seen)) return null;
  return bodyDoors(site, shape, { has: seen }, pins(site, more)) ? { has: seen, order, from } : null;
}
/** Can everything still be walked to from the gate, once `more` stand too. */
export const allReached = (site: Site, more: readonly Stamp[] = []): boolean => !!walkOf(site, more);
/** The ground somebody can walk to from the gate, each tile with the one before it; null: something is shut in. */
export function reach(site: Site): Map<string, string> | null {
  const walk = walkOf(site, []), { names } = landOf(site);
  return walk && new Map(walk.order.map((i) => [names[i], walk.from[i] < 0 ? "" : names[walk.from[i]]]));
}
/** The steps to each cell of `ground` from the nearest of these, no farther than `most`. */
export function stepsFrom(start: Iterable<string>, ground: ReadonlyMap<string, string>, most = Infinity): Map<string, number> {
  const steps = new Map([...start].map((k) => [k, 0]));
  for (const [k, n] of steps) if (n < most) for (const b of around(k)) if (!steps.has(b) && ground.has(b)) steps.set(b, n + 1);
  return steps;
}
