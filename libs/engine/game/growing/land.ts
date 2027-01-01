/** The land about a growing building and what the generator is asked: the forbidden tiles, the lane, the ask. */

import { lampFirst, LAMPS_PUT } from "../quarters/lamps.ts";
import { bodies } from "../cityMayor/bodies.ts";
import { placedOf } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { builtTiles, pathPoints } from "../sites/built.ts";
import { tileKey } from "../roads/graph.ts";
import { seatOf } from "../quarters/room.ts";
import type { GrowAnswer, GrowAsk, GrowsDef, GrowState } from "./types.ts";
import { counted } from "./free.ts";
import { followsGround, NO_GROUND, quarterLand, tooSteep } from "../quarters/heights.ts";
import { flagAsk, waysOf } from "../quarters/ways.ts";
import { villageKeep } from "../land/terraform.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "../types.ts";
import { monoTaken } from "../mono/look.ts";
import { defOf, growsOf, kindOf, baseCells, newGrow } from "./lookup.ts";

/** The difference of level a building that stands on one level accepts between its own and the ground it spreads on. */
export const GROW_GAP = 3;

/** The highest clean wall a growing quarter leaves against a street or another building. */
export const WALL_MOST = 3;

/** The front of the start building at turn 0 to 3 (as arms.ts). */
const FRONT = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** N, E, S, W: the sides a gate may be on (`GrowState.gate`). */
export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The lane kept free from the front of the start building outward (from its gate, when it has one): "x,y" from the start tile. */
function laneOf(p: Placed, reach: number, gate = p.grow?.gate): string[] {
  const base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y))), [fx, fy] = gate === undefined ? FRONT[p.r & 3] : SIDES[gate];
  return Array.from({ length: reach }, (_, i) => [fx * (i + 1), fy * (i + 1)]).filter(([x, y]) => !base.has(tileKey(p.x + x, p.y + y))).map(([x, y]) => `${x},${y}`);
}

/** The land as growth reads it (the page's land gives it: `view.growLand`). */
export interface GrowGround {
  water(x: number, y: number): boolean;
  level(x: number, y: number): number;
  /** The level on screen, eased ground about the grown buildings included: what a ground tool starts from. Absent: `level`. */
  shown?(x: number, y: number): number;
  /** The level without the ground of the grown buildings: the map's, or that of the earthworks. Absent: `level`. */
  under?(x: number, y: number): number;
  /** Ground of a town or a village. */
  kept?(x: number, y: number): boolean;
  /** A seam: only what digs it is built on it. */
  ore?(x: number, y: number): boolean;
}

/** What forbids a tile to a building. `lane`: the way to its door, `player`: they stand there. */
export type GrowCause = "building" | "path" | "water" | "village" | "ore" | "steep" | "lane" | "player";

/** The land about a quarter that follows it (`GrowAsk.land`); undefined: it stands on one level, or there is no land to ask. */
function landAsk(land: GrowGround | undefined, g: GrowsDef, p: Placed): number[] | undefined {
  if (!land || !followsGround(g.config)) return undefined;
  const at = land.under ?? land.level;
  return quarterLand(g.reach, p.grow!.level, (dx, dy) => land.water(p.x + dx, p.y + dy) ? undefined : at(p.x + dx, p.y + dy));
}

/**
 * The tiles forbidden to building `id`, as "x,y" from its start tile, each with all that forbids it. Rocks and plants
 * do not: they go (`clearPlants`). `gate`: where the lane goes (absent: as the building has it; null: no lane).
 */
export function growCauses(s: GameState, rules: Rules, land: GrowGround | undefined, id: number, gate?: number | null, slope?: number[]): Map<string, GrowCause[]> {
  const out = new Map<string, GrowCause[]>(), p = placedOf(s, id), g = p && growsOf(rules, p);
  if (!p?.grow || !g) return out;
  const own = new Set(p.cells.map((c) => tileKey(c.x, c.y))), base = new Set(baseCells(p).map((c) => tileKey(c.x, c.y)));
  // built on by another: not by this building, nor by a part of it
  const built = builtTiles(s.placed), mine = new Set([id, ...s.placed.flatMap((q) => q.part?.of === id ? [q.id] : [])]);
  const taken = { has: (k: string) => !!built.get(k)?.some((o) => !mine.has(o)) };
  const rails = monoTaken(s);
  const village = villageKeep(s, rules), me = new Set(bodies(s).map((at) => tileKey(Math.floor(at.x), Math.floor(at.y))));
  // there is always a way to the door
  const lane = new Set(gate === null ? [] : laneOf(p, g.reach, gate));
  const ground = slope ?? landAsk(land, g, p), climbs = ground && tooSteep(ground, g.reach);
  // a camp of miners is there for the seams: its mines stand on them (`seatOf`)
  const digs = g.kinds.some((k) => k.near === "ore");
  // the slopes drawn about the quarters keep nothing: a tile is judged on the ground of the map under them
  const under = (x: number, y: number) => (land!.under ?? land!.level)(x, y);
  const walled = (x: number, y: number) => SIDES.some(([a, b]) => {
    const k = tileKey(x + a, y + b), other = taken.has(k) ? land!.level(x + a, y + b) : s.paths[k] ? under(x + a, y + b) : undefined;
    return other !== undefined && Math.abs(other - (climbs ? under(x, y) : p.grow!.level)) > WALL_MOST;
  });
  const steep = (x: number, y: number) => walled(x, y) || (climbs ? climbs(x - p.x, y - p.y) : Math.abs(under(x, y) - p.grow!.level) > GROW_GAP);
  for (let dx = -g.reach; dx <= g.reach; dx++) {
    for (let dy = -g.reach; dy <= g.reach; dy++) {
      const x = p.x + dx, y = p.y + dy, k = tileKey(x, y);
      if (base.has(k)) continue;
      const why: GrowCause[] = [];
      // the mayor keeps a tile between his quarters and what stands, but for the way in (cityMayor/day/join.ts)
      const edge = !!p.gift?.site && !own.has(k), beside = (is: (k: string) => boolean) => edge && SIDES.some(([a, b]) => is(tileKey(x + a, y + b)));
      if (taken.has(k) || beside((n) => taken.has(n))) why.push("building");
      if (lane.has(`${dx},${dy}`)) why.push("lane");
      if (s.paths[k] || beside((n) => !!s.paths[n]) || rails.has(k)) why.push("path");
      // never on a deposit, but for a camp of miners (what stands there already stays)
      if (!digs && !own.has(k) && land?.ore?.(x, y)) why.push("ore");
      if (land?.water(x, y)) why.push("water");
      if (village(x, y) || land?.kept?.(x, y)) why.push("village");
      if (me.has(k)) why.push("player");
      if (land && !own.has(k) && steep(x, y)) why.push("steep");
      if (why.length) out.set(`${dx},${dy}`, why);
    }
  }
  return out;
}

/**
 * The tiles forbidden to building `id`: what the generator may not use. Not the one the player stands on: the page
 * moves them off what grows, and a piece tried while they were elsewhere must not fail because they walked there.
 */
export const growBlocked = (s: GameState, rules: Rules, land: GrowGround | undefined, id: number, gate?: number | null): string[] =>
  [...growCauses(s, rules, land, id, gate)].flatMap(([k, why]) => why.some((w) => w !== "player") ? [k] : []);

/** A short print of the ground an ask was made of. */
const groundPrint = (ask: GrowAsk): number => [...`${ask.blocked.join(";")}|${ask.roads?.join(";") ?? ""}|${ask.land?.join() ?? ""}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) | 0, -2128831035);

/** A start that found no room is asked again when the ground round it has changed; looked at every few seconds. */
export function askStart(c: Ctx, p: Placed, dt: number): void {
  const o = p.grow!.order!;
  if (o.asked && Math.floor(c.s.time / 5) === Math.floor((c.s.time - dt) / 5)) return;
  const ask = askOf(c, p), ground = groundPrint(ask);
  if (o.asked && o.ground === ground) return;
  o.asked = true, o.ground = ground;
  c.events.push({ type: "growReady", id: p.id, ask });
}

/** The village paths a building at `p` may come by. */
export function roadsOf(s: GameState, p: Pick<Placed, "x" | "y">, reach: number): { roads?: string[] } {
  const { x, y } = pathPoints(s.paths), roads: string[] = [];
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - p.x, dy = y[i] - p.y;
    if (Math.abs(dx) <= reach + 1 && Math.abs(dy) <= reach + 1) roads.push(`${dx},${dy}`);
  }
  return roads.length ? { roads } : {};
}

/** Units as the generator takes them. A kind the building no longer grows aims at nothing. */
export const askUnits = (g: GrowsDef, kinds: readonly string[]): GrowAsk["units"] =>
  kinds.map((id) => {
    const k = kindOf(g, id);
    return { target: k?.target ?? "", bias: k?.bias ?? "radial", targetFirst: !!k?.targetFirst, steps: k?.steps ?? 0, ...(k?.group ? { group: k.group } : {}), ...(k?.way ? { way: k.way } : {}) };
  });

/** What will be asked for the first unit of the order, before it is paid: for the page, to mark the ground. Null: nothing to come. */
export function nextAsk(s: GameState, rules: Rules, land: GrowGround | undefined, p: Placed): GrowAsk | null {
  if (!p.grow?.order?.units.length || !p.grow.grown.length || !growsOf(rules, p)) return null;
  return askOf({ s, rules, view: land && { growLand: () => land } } as unknown as Ctx, p);
}

/** What the generator is asked for the first unit of the order of `p`. */
export function askOf(c: Ctx, p: Placed): GrowAsk {
  const g = growsOf(c.rules, p)!, grow = p.grow!, first = grow.order?.units[0];
  const lamp = lampFirst(c.rules, p);
  const units: GrowAsk["units"] = first ? askUnits(g, [first.kind]) : [];
  if (lamp) units.unshift({ ...askUnits(g, [lamp.id])[0], group: LAMPS_PUT, lamp: true });
  // a new building: the lane is told apart, for one that starts with its own gate
  const { causes, ...ground } = askGround(c.s, c.rules, c.view?.growLand?.(c.s), p, grow.grown.length ? undefined : null);
  // a mine stands on its deposit, a block of water on the shore: they grow that way, whatever the flag of the player says
  const { seams, on: ores, shore } = seatOf(c.s, c.rules, c.view, p, g, first && kindOf(g, first.kind));
  const blocked = [...causes].flatMap(([k, why]) => why.some((w) => w !== "player") ? [k] : []), shut = new Set(blocked);
  // a deposit that something else forbids (a slope, a path, a building) is no place for a mine
  const on = ores?.filter((k) => !shut.has(k)), toward = (on ?? shore)?.[0];
  return {
    config: g.config,
    seed: grow.seed,
    ...(grow.grown.length ? { from: fromOf(grow) } : {}),
    units,
    blocked: [...blocked, ...seams ?? []],
    ...(on ? { on } : {}),
    ...(shore ? { shore } : {}),
    ...(grow.grown.length ? {} : { lane: laneOf(p, g.reach), footprint: baseCells(p).map((c) => `${c.x - p.x},${c.y - p.y}`) }),
    ...ground,
    ...(toward ? { flag: toward.split(",").map(Number) as [number, number] } : {}),
  };
}

/** What stands, as the generator is given it. */
export const fromOf = (grow: GrowState): NonNullable<GrowAsk["from"]> =>
  ({ names: grow.names, grown: grow.grown, done: grow.done, closed: grow.closed, ...(grow.relief ? { relief: grow.relief } : {}) });

/** All an ask says of the place of `p`, but its forbidden tiles, given with what forbids them. */
export function askGround(s: GameState, rules: Rules, land: GrowGround | undefined, p: Placed, gate?: number | null): { causes: Map<string, GrowCause[]> } & Pick<GrowAsk, "roads" | "reach" | "land" | "flag" | "ways"> {
  const g = growsOf(rules, p)!, slope = landAsk(land, g, p);
  return {
    causes: growCauses(s, rules, land, p.id, gate, slope),
    ...roadsOf(s, p, g.reach),
    reach: g.reach,
    ...(slope?.some((v) => v && v !== NO_GROUND) ? { land: slope } : {}),
    ...flagAsk(p),
    ...(followsGround(g.config) ? { ways: waysOf(g, counted(g, p.grow!.done)) } : {}),
  };
}

/** What would be asked for a building of `build` placed now on `cells`: the placing ghost, before the building is there. */
export function startAsk(s: GameState, rules: Rules, land: GrowGround | undefined, build: string, r: number, cells: Point[]): GrowAsk | null {
  if (!defOf(rules, build)?.grows || !cells.length) return null;
  // the start tile is the first cell, as placing gives it (hand.ts)
  const [{ x, y }] = cells, id = s.nextId;
  // the seed and the level it will be given (state.ts)
  const p = { id, build, x, y, r, cells, grow: newGrow((s.seed + id * 7919) >>> 0, land?.level(x, y) ?? 0, cells.length) } as Placed;
  return askOf({ s: { ...s, placed: [...s.placed, p] }, rules, view: land && { growLand: () => land } } as unknown as Ctx, p);
}

/** What would be asked next for a building not placed yet, whose start at `at` got this `answer`: its first unit of `kind`. */
export function firstAsk(s: GameState, rules: Rules, view: WorldView, build: string, at: Point, answer: GrowAnswer & { ok: true }, kind: string): GrowAsk {
  const id = s.nextId, { names, grown, closed, relief, gate } = answer, level = view.growLand?.(s).level(at.x, at.y) ?? 0;
  const cells = [at, ...[...grown, ...closed].flatMap(([x, y]) => x || y ? [{ x: at.x + x, y: at.y + y }] : [])];
  const grow: GrowState = { ...newGrow((s.seed + id * 7919) >>> 0, level, 1), names, grown, closed, ...(relief?.some((n) => n) ? { relief } : {}), ...(gate !== undefined ? { gate } : {}), order: { units: [{ kind, n: 1 }] } as GrowState["order"] };
  const p = { id, build, x: at.x, y: at.y, r: 0, cells, grow } as Placed;
  return askOf({ s: { ...s, placed: [...s.placed, p] }, rules, view } as unknown as Ctx, p);
}
