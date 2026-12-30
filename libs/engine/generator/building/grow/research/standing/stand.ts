/** What is worked out of what stands and asked for again and again until something more stands: its houses, its levels, where somebody can walk. Pure. */
import { landIndex, landSide } from "../../../../../game/quarters/heights.ts";
import type { Fixed, Held, Room } from "../ground/earth.ts";
import { around, key, spot } from "../researchTiles.ts";
import type { Site } from "../site.ts";
import { bodyDoors, housesOf, passed, pins, shapeOf, solids } from "./standing.ts";
import { standOf } from "./stands.ts";
import type { House, Shaped, Stamp } from "../types.ts";

/** What stands, each part worked out when it is first asked for. Never write into it. */
export interface Stand {
  readonly full: ReadonlyMap<string, string>;
  readonly shape: Shaped;
  readonly houses: readonly House[];
  readonly fixed: Fixed;
  readonly room: Room;
  readonly walls: Walls;
  /** Where somebody can walk to from the gate, 1 on the grid of the land; null: something is shut in. */
  readonly walked: Uint8Array | null;
}
/** What the walk from the gate reads of what stands, on the grid of the land. */
interface Walls {
  /** Where one may walk: past what stands, and over the ways through the houses. */
  open: Uint8Array;
  /** Of each thing that is to be come to, the tiles from which it is. */
  need: number[][];
}
/** What stands now. Whoever adds to it (`raise`, a piece of way) tells it: `changed`. */
export function standIn(site: Site): Stand {
  if (site.stand) return site.stand;
  const once = <T>(make: () => T) => { let made: T | undefined; return () => made ??= make(); };
  const full = once(() => solids(site)), shape = once(() => shapeOf(site, site.stamps)), houses = once(() => housesOf(site, shape())), fixed = once(() => pins(site));
  const room = once(() => site.earth.room(fixed())), walls = once(() => wallsOf(site, full(), shape()));
  let walked: Uint8Array | null | undefined;
  return site.stand = {
    get full() { return full(); },
    get shape() { return shape(); },
    get houses() { return houses(); },
    get fixed() { return fixed(); },
    get room() { return room(); },
    get walls() { return walls(); },
    get walked() { return walked === undefined ? walked = walkedOf(site) : walked; },
  };
}
/** Where a tile is on the grid of the land; -1: past it. */
function indexIn(site: Site, k: string): number {
  const [x, y] = spot(k), { reach } = site.ask;
  return Math.max(Math.abs(x), Math.abs(y)) > reach + 1 ? -1 : landIndex(reach, x, y);
}
/** From where one comes to this; null: nobody has to. (A hall that is no unit of a house is a module of an old save: it stands, and nothing more.) */
function needOf(site: Site, s: Stamp): number[] | null {
  const { KINDS, cellsOf, doorsOf } = site, { touch } = standOf(KINDS[s.kind]);
  if (!touch || s === site.side || KINDS[s.kind]?.onto) return null;
  return (touch === "side" ? cellsOf(s).flatMap((p) => around(key(p.x, p.y))) : doorsOf(s).slice(0, 2)).map((k) => indexIn(site, k)).filter((i) => i >= 0);
}
function wallsOf(site: Site, full: ReadonlyMap<string, string>, { through }: Shaped): Walls {
  const { dry } = landOf(site), open = dry.slice();
  for (const k of full.keys()) {
    const i = indexIn(site, k);
    if (i >= 0) open[i] = 0;
  }
  for (const i of through.map((k) => indexIn(site, k))) if (i >= 0) open[i] = dry[i];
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
/** The walk from the gate over `open`: the tiles in the order it comes to them, and from which each (-2: nobody came there, -1: the start). */
function flood(site: Site, open: Uint8Array): { order: number[]; from: Int32Array } {
  const { side } = landOf(site), start = indexIn(site, [...site.lane][0]), from = new Int32Array(open.length).fill(-2), order = open[start] ? [start] : [], beside = [-side, 1, side, -1];
  for (const i of order) from[i] = -1;
  for (const i of order) for (const d of beside) if (open[i + d] && from[i + d] === -2) from[i + d] = i, order.push(i + d);
  return { order, from };
}
const gridOf = (site: Site, open: Uint8Array): Uint8Array => {
  const out = new Uint8Array(open.length);
  for (const i of flood(site, open).order) out[i] = 1;
  return out;
};
/** Do the walked tiles along `taken` hang together about it: then all that was walked to still is without it. */
function goesRound(walked: Uint8Array, taken: ReadonlySet<number>, side: number): boolean {
  const beside = [-side, 1, side, -1], round = [...beside, 1 - side, side + 1, side - 1, -side - 1], on = (i: number) => walked[i] && !taken.has(i);
  const rim = new Set<number>(), along: number[] = [];
  for (const i of taken) {
    for (const d of round) if (on(i + d)) rim.add(i + d);
    for (const d of beside) if (on(i + d)) along.push(i + d);
  }
  const met = new Set(along.slice(0, 1));
  for (const i of met) for (const d of beside) if (rim.has(i + d)) met.add(i + d);
  return along.every((i) => met.has(i));
}
/** `walked` with these tiles taken too, over `open()`: mostly what is added is walked round, then nothing else changes. */
function without(site: Site, walked: Uint8Array | null | undefined, taken: ReadonlySet<number>, open: () => Uint8Array): Uint8Array {
  if (!walked || taken.has(indexIn(site, [...site.lane][0])) || !goesRound(walked, taken, landOf(site).side)) return gridOf(site, open());
  const out = walked.slice();
  for (const i of taken) out[i] = 0;
  return out;
}
/** Is nothing shut in where one walks here, with `more` too. */
function allCome(site: Site, shape: Shaped, walked: Uint8Array, more: readonly Stamp[] = []): boolean {
  const { cellsOf, lane, ring, wide, hasDoor, doorsOf, free, ups } = site, stand = standIn(site), seen = (k: string) => !!walked[indexIn(site, k)];
  for (const need of [...stand.walls.need, ...more.map((s) => needOf(site, s))]) if (need && !need.some((i) => walked[i])) return false;
  if (![...ring.keys(), ...lane, ...wide.keys(), ...passed(shape)].every(seen)) return false;
  // the levels held once they stand (`pins`)
  const fixed: Held = stand.fixed.copy();
  for (const s of more) if (hasDoor(s)) for (const k of doorsOf(s).slice(0, 2)) if (free(...spot(k))) {
    fixed.set(k, s.up, true);
    if (ups.has(k)) fixed.set(k, ups.get(k)!);
  }
  for (const s of more) for (const p of cellsOf(s)) fixed.set(key(p.x, p.y), s.up);
  return !!bodyDoors(site, shape, { has: seen }, fixed, stand.full);
}
/** Where one walks among what stands now, from where one did before the last of it. */
function walkedOf(site: Site): Uint8Array | null {
  const { walls: { open }, shape } = standIn(site), before = site.trodden?.open, taken = new Set<number>();
  let less = !!before;
  if (before) for (let i = 0; i < open.length; i++) if (open[i] !== before[i]) {
    if (open[i]) less = false;
    taken.add(i);
  }
  const walked = without(site, less ? site.trodden!.walked : null, taken, () => open);
  if (!allCome(site, shape, walked)) return null;
  return site.trodden = { open, walked }, walked;
}
/** Can everything still be walked to from the gate, once `more` stand too and these tiles are `shut`. */
export function allReached(site: Site, more: readonly Stamp[] = [], shut: readonly string[] = []): boolean {
  const stand = standIn(site), { through } = stand.shape;
  if (!more.length && !shut.length) return !!stand.walked;
  const shape = more.some((s) => site.isBody(s) || site.isSlim(s)) ? shapeOf(site, [...site.stamps, ...more]) : stand.shape;
  const taken = new Set([...shut, ...more.flatMap((s) => site.cellsOf(s).map((p) => key(p.x, p.y)))].map((k) => indexIn(site, k)).filter((i) => i >= 0));
  const same = shape.through.length === through.length && shape.through.every((k) => through.includes(k));
  // (the tiles of a way through are no part of what is taken)
  if (!same) for (const k of shape.through) taken.delete(indexIn(site, k));
  const open = () => {
    const { dry } = landOf(site), out = stand.walls.open.slice();
    for (const i of taken) out[i] = 0;
    for (const i of shape.through.map((k) => indexIn(site, k))) if (i >= 0) out[i] = dry[i];
    return out;
  };
  return allCome(site, shape, without(site, same ? stand.walked : null, taken, open), more);
}
/** Whether a tile is walked to from the gate; null: something is shut in. */
export function reached(site: Site): { has(k: string): boolean } | null {
  const { walked } = standIn(site);
  return walked && { has: (k) => !!walked[indexIn(site, k)] };
}
/** The ground somebody can walk to from the gate, each tile with the one before it; null: something is shut in. */
export function reach(site: Site): Map<string, string> | null {
  const { walked, walls } = standIn(site), { names } = landOf(site);
  if (!walked) return null;
  const { order, from } = flood(site, walls.open);
  return new Map(order.map((i) => [names[i], from[i] < 0 ? "" : names[from[i]]]));
}
/** The steps to each cell of `ground` from the nearest of these, no farther than `most`. */
export function stepsFrom(start: Iterable<string>, ground: { has(k: string): boolean }, most = Infinity): Map<string, number> {
  const steps = new Map([...start].map((k) => [k, 0]));
  for (const [k, n] of steps) if (n < most) for (const b of around(k)) if (!steps.has(b) && ground.has(b)) steps.set(b, n + 1);
  return steps;
}
