/** What is worked out of what stands and asked for again and again until something more stands: its houses, its levels, where somebody can walk. Pure. */
import { landIndex, landSide } from "../../../../game/quarterHeights.ts";
import type { Fixed, Held, Room } from "./earth.ts";
import { around, key, spot } from "./researchTiles.ts";
import type { Site } from "./site.ts";
import { bodyDoors, housesOf, passed, pins, shapeOf, solids } from "./standing.ts";
import { standOf } from "./stands.ts";
import type { House, Shaped, Stamp } from "./types.ts";

/** What stands, each part worked out when it is first asked for. Never write into it. */
export interface Stand {
  readonly full: ReadonlyMap<string, string>;
  readonly shape: Shaped;
  readonly houses: readonly House[];
  readonly fixed: Fixed;
  readonly room: Room;
  readonly walls: Walls;
}
/** What the walk from the gate reads of what stands, on the grid of the land. */
interface Walls {
  /** Where one may walk. */
  open: Uint8Array;
  /** Of each thing that is to be come to, the tiles from which it is. */
  need: number[][];
}
/** What stands now. Whoever adds to it (`raise`, a piece of way) drops `site.stand`. */
export function standIn(site: Site): Stand {
  if (site.stand) return site.stand;
  const once = <T>(make: () => T) => { let made: T | undefined; return () => made ??= make(); };
  const full = once(() => solids(site)), shape = once(() => shapeOf(site, site.stamps)), houses = once(() => housesOf(site, shape())), fixed = once(() => pins(site));
  const room = once(() => site.earth.room(fixed())), walls = once(() => wallsOf(site, full()));
  return site.stand = {
    get full() { return full(); },
    get shape() { return shape(); },
    get houses() { return houses(); },
    get fixed() { return fixed(); },
    get room() { return room(); },
    get walls() { return walls(); },
  };
}
const within = (site: Site, k: string) => { const [x, y] = spot(k); return Math.max(Math.abs(x), Math.abs(y)) <= site.ask.reach + 1; };
const indexIn = (site: Site, k: string) => landIndex(site.ask.reach, ...spot(k));
/** From where one comes to this; null: nobody has to. (A hall that is no unit of a house is a module of an old save: it stands, and nothing more.) */
function needOf(site: Site, s: Stamp): number[] | null {
  const { KINDS, cellsOf, doorsOf } = site, { touch } = standOf(KINDS[s.kind]);
  if (!touch || s === site.side || KINDS[s.kind]?.onto) return null;
  return (touch === "side" ? cellsOf(s).flatMap((p) => around(key(p.x, p.y))) : doorsOf(s).slice(0, 2)).filter((k) => within(site, k)).map((k) => indexIn(site, k));
}
function wallsOf(site: Site, full: ReadonlyMap<string, string>): Walls {
  const open = landOf(site).dry.slice();
  for (const k of full.keys()) if (within(site, k)) open[indexIn(site, k)] = 0;
  return { open, need: site.stamps.flatMap((s) => { const need = needOf(site, s); return need ? [need] : []; }) };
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
/** The walk from the gate once `more` stand too, and with these tiles `shut`; null: something is shut in. */
function walkOf(site: Site, more: readonly Stamp[], shut: readonly string[] = []): Walk | null {
  const { cellsOf, lane, ring, wide, hasDoor, doorsOf, free, ups } = site, { side, dry } = landOf(site), stand = standIn(site);
  const shape = more.some((s) => site.isBody(s) || site.isSlim(s)) ? shapeOf(site, [...site.stamps, ...more]) : stand.shape;
  const inside = (k: string) => within(site, k), at = (k: string) => indexIn(site, k), open = stand.walls.open.slice(), start = [...lane][0], taken = new Set([...shut, ...more.flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
  for (const k of taken) if (inside(k)) open[at(k)] = 0;
  // the ways through the houses are walked
  for (const k of shape.through) if (inside(k)) open[at(k)] = dry[at(k)];
  const closed = (taken.has(start) || stand.full.has(start)) && !shape.through.includes(start);
  // -2: nobody came there, -1: the start
  const from = new Int32Array(side * side).fill(-2), order = closed ? [] : [at(start)], beside = [-side, 1, side, -1];
  for (const i of order) from[i] = -1;
  for (const i of order) for (const d of beside) if (open[i + d] && from[i + d] === -2) from[i + d] = i, order.push(i + d);
  const seen = (k: string) => inside(k) && from[at(k)] !== -2;
  for (const need of [...stand.walls.need, ...more.map((s) => needOf(site, s))]) if (need && !need.some((i) => from[i] !== -2)) return null;
  if (![...ring.keys(), ...lane, ...wide.keys(), ...passed(shape)].every(seen)) return null;
  // the levels held once they stand (`pins`)
  const fixed: Held = stand.fixed.copy();
  for (const s of more) if (hasDoor(s)) for (const k of doorsOf(s).slice(0, 2)) if (free(...spot(k))) {
    fixed.set(k, s.up, true);
    if (ups.has(k)) fixed.set(k, ups.get(k)!);
  }
  for (const s of more) for (const p of cellsOf(s)) fixed.set(key(p.x, p.y), s.up);
  return bodyDoors(site, shape, { has: seen }, fixed, stand.full) ? { has: seen, order, from } : null;
}
/** Can everything still be walked to from the gate, once `more` stand too and these tiles are `shut`. */
export const allReached = (site: Site, more: readonly Stamp[] = [], shut: readonly string[] = []): boolean => !!walkOf(site, more, shut);
/** `reach`, only asked whether a tile is walked to. */
export const reached = (site: Site): { has(k: string): boolean } | null => walkOf(site, []);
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
