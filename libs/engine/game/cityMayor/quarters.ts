/**
 * The quarters the mayor places: which one the city wants next, and where: on the ground of a patch of resources at the
 * end of its road (../streets/roads.ts), or at the best plot along the streets that stand (../streets/plots.ts). Pure.
 */
import { GROW_GAP } from "../growing/land.ts";
import { BIG, BOXES, HAMLET } from "../mayor/place/landConfig.ts";
import { followsGround } from "../quarters/heights.ts";
import { groundFor } from "../streets/camps.ts";
import { type Need, Patches } from "../streets/patches.ts";
import type { StreetPlan } from "../streets/plan.ts";
import { type Box, box, landAt, type Plot, plotsAlong, within } from "../streets/plots.ts";
import type { PatchPlan } from "../streets/roads.ts";
import { far, keyOf, type StreetGround, type Tile } from "../streets/tiles.ts";
import { chains } from "./chains.ts";
import { PAVING } from "./free.ts";
import { groundOf, offSeams, type PlanAsk } from "./ground.ts";
import { claimOf, leavesRoom, offStreets } from "./room.ts";
import type { Section } from "./types.ts";

/** How far a family may be ahead of the one that lacks most, in shares. */
const AHEAD = 1.5;
/** The ground the start of a quarter takes, its door to the north. */
const START = box(-4, 2, -1, 6);
/** The least ground a quarter may have, when no plot of its full size is left. */
const TIGHT = box(-9, 8, -1, 12);
/** What a quarter is likely to take of its full land: a compact city keeps no more for one, but what it has grown on. */
const LIKELY = box(-8, 8, -2, 12);
/** Tiles kept about what a quarter has grown on. */
const ROOM = 2;
/** The side of the smallest ground of a quarter: a strip narrower than that stays empty. */
const PLOT = 14;
/** For pickers: the times what a post asks that make a place full, what each full one is worth in tiles, and the places compared. */
const FULL = 4, TAKES = 25, LOOKED = 60;
/** Tiles from the start of a quarter of mines: to the deposit it is founded for, and to those it counts as its own. */
const DIGS = 16, REACHED = 23;
/** Alone, he digs no farther than this from the totem. */
const FAR = 75;
/** Streets to come whose ground is kept free: the next ones. */
const SOON = 4;
/** A compact city: a plot this near to the town touches it, each tile farther counts this many times; what less than the full ground costs, and how far from the best a plot is still as good; tiles of walk. */
const TOUCH = 4, APART = 2, SHORT_OF = 14, ALIKE = 6;
/** And there: how far the lands kept may lie on one another; the tiles of side against a neighbour that are worth one of walk, those counted at most; the tiles of ground lost in a strip that cost one; what water with no way over costs. */
const LAP = 3, SIDE_WORTH = 2, SIDES_MOST = 36, STRIP_COST = 8, WET = 100;
/** Plots given at once: the rules may refuse the first ones. */
const PLOTS = 6;
/** What a city wants, for one of the others: the first of the list comes first. */
const SHARES: [family: string, share: number][] = [["home", 3], ["harvest", 1], ["store", 1], ["craft", 1.5], ["farm", 1], ["mine", 1], ["research", 1], ["stone", 0.5]];

export const familyOf = (build: string): string => build.replace(/^grow_/, "").replace(/\d+$/, "");
/** Is it of the town itself? Pickers and mines stand by what they take. */
export const ofTown = (build: string): boolean => !["harvest", "mine"].includes(familyOf(build));
/** Tiles of free ground between two lands. */
export const gap = (a: Box, b: Box): number => Math.max(0, a.x0 - b.x1 - 1, b.x0 - a.x1 - 1, a.y0 - b.y1 - 1, b.y0 - a.y1 - 1);
/** A land as its neighbours may crowd it: a quarter rarely grows to the edge of what it keeps. */
export const crowded = ({ x0, x1, y0, y1 }: Box): Box => box(x0 + LAP, x1 - LAP, y0 + LAP, y1 - LAP);
/**
 * How badly a land fits the town, in tiles of walk, less than nothing when it fits well: away from all, leaving strips too
 * narrow for another quarter, or across water; against its neighbours is good. `wet`: water nobody can cross.
 */
export function misfit(town: readonly Box[], land: Box, wet: (x: number, y: number) => boolean): number {
  let nearest = Infinity, sides = 0, lost = 0, dry = false;
  for (const t of town) {
    const g = gap(t, land), side = Math.max(Math.min(t.x1, land.x1) - Math.max(t.x0, land.x0), Math.min(t.y1, land.y1) - Math.max(t.y0, land.y0)) + 1;
    nearest = Math.min(nearest, g);
    if (side > 0 && g <= TOUCH) sides += side;
    else if (side > 0 && g < PLOT) lost += side * (g - TOUCH);
    dry ||= g < PLOT && !crosses(t, land, wet);
  }
  // none near: the closest one tells whether water lies between
  if (!dry && nearest >= PLOT) dry = !crosses(town.reduce((a, b) => gap(a, land) <= gap(b, land) ? a : b), land, wet);
  return APART * Math.max(0, nearest - TOUCH) - Math.min(SIDES_MOST, sides) / SIDE_WORTH + lost / STRIP_COST + (dry ? 0 : WET);
}
/** Is there water on the straight line between the middles of two lands? */
function crosses(a: Box, b: Box, wet: (x: number, y: number) => boolean): boolean {
  const ax = (a.x0 + a.x1) / 2, ay = (a.y0 + a.y1) / 2, dx = (b.x0 + b.x1) / 2 - ax, dy = (b.y0 + b.y1) / 2 - ay, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  for (let i = 1; i < n; i++) if (wet(Math.round(ax + dx * i / n), Math.round(ay + dy * i / n))) return true;
  return false;
}
const landOf = (q: Tile & { build: string; side?: number }): Box => landAt(BOXES[q.build] ?? BIG, q, q.side ?? 0);

/** The part of its full land a compact city plans a quarter on; a quarter of mines has its deposits all over it. */
export const likely = (build: string, size: Box): Box => isMine(build) ? size : box(Math.max(size.x0, LIKELY.x0), Math.min(size.x1, LIKELY.x1), Math.max(size.y0, LIKELY.y0), Math.min(size.y1, LIKELY.y1));
/** The land a compact city keeps for a quarter that stands: the likely one, and as it grows, some room about its tiles. */
export function livingLand(q: Tile & { build: string; side?: number; grown?: Box }): Box {
  const size = BOXES[q.build] ?? BIG, full = landAt(size, q, q.side ?? 0), core = landAt(likely(q.build, size), q, q.side ?? 0), g = q.grown;
  if (!g) return core;
  return box(
    Math.max(full.x0, Math.min(core.x0, g.x0 - ROOM)), Math.min(full.x1, Math.max(core.x1, g.x1 + ROOM)),
    Math.max(full.y0, Math.min(core.y0, g.y0 - ROOM)), Math.min(full.y1, Math.max(core.y1, g.y1 + ROOM)),
  );
}

/** One tile more all round: a quarter does not grow against a street, its gate alone is joined. */
const edged = ({ x0, x1, y0, y1 }: Box): Box => box(x0 - 1, x1 + 1, y0 - 1, y1 + 1);

/** The land the quarters that stand keep. */
export const landsOf = (ask: PlanAsk): Box[] => ask.quarters.map(landOf);

/** The patches known, with what the quarters that stand take already. */
export function patchesOf(ask: PlanAsk, water: (x: number, y: number) => boolean, reach: number): PatchPlan | undefined {
  if (!ask.needs.length) return undefined;
  const takers = (n: Need): Tile[] => ask.quarters.filter((q) => q.build === n.quarter).map((q) => {
    const b = landAt(START, q, q.side ?? 0);
    return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  });
  const patches = new Patches({ needs: ask.needs, centre: ask.hall[0], reach, known: () => true, view: { water, of: (item) => ask.found[ask.needs.find((n) => n.item === item)!.key] ?? [] } });
  const sources = new Set(ask.needs.filter((n) => isMine(n.quarter) ? !minesLeft(ask, n).length : takers(n).some((q) => patches.around({ ...n, radius: n.radius + 4 }, q).length >= n.n)).map((n) => n.key));
  const picks = { land: edged(BOXES.grow_harvest1), start: START, climb: GROW_GAP };
  const mines = { land: edged(BOXES.grow_mine2), start: START, climb: GROW_GAP, near: DIGS };
  return { patches, age: ask.age, sources, sizes: { picks, mines, hamlet: { land: HAMLET, start: START, climb: GROW_GAP }, post: () => ({ w: 3, h: 3 }) } };
}

const isMine = (build?: string): boolean => !!build && familyOf(build) === "mine";
const near = (a: Tile, b: Tile, reach: number): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= reach;

/** The tiles of deposit known for this need, when no quarter of mines that stands has any in reach; else none. */
function minesLeft(ask: PlanAsk, need: Need): Tile[] {
  const list = (ask.found[need.key] ?? []).filter((t) => t.pieces !== undefined && (!need.vein || t.label.startsWith(need.vein)));
  return list.length < need.n || ask.quarters.some((q) => isMine(q.build) && list.some((t) => near(t, q, REACHED))) ? [] : list;
}
/** What the present ages dig and the city does not yet, near enough for a mayor who works alone. */
const toDig = (ask: PlanAsk): { need: Need; tiles: Tile[] }[] => ask.needs.filter((n) => isMine(n.quarter) && n.age <= ask.age && ask.builds.some((b) => b.build === n.quarter)).flatMap((need) => {
  const tiles = minesLeft(ask, need).filter((t) => far(t, ask.hall[0]) <= FAR);
  return tiles.length >= need.n ? [{ need, tiles }] : [];
});

/** The families the city lacks most, the first one first, each with its newest build. */
export function wanted(ask: PlanAsk): string[] {
  const n = new Map<string, number>();
  for (const q of ask.quarters) n.set(familyOf(q.build), (n.get(familyOf(q.build)) ?? 0) + 1);
  const list = SHARES.flatMap(([family, share], i) => {
    if (family === "store" && ask.stocked || family === "mine" && !toDig(ask).length) return [];
    const [best] = ask.builds.filter((b) => familyOf(b.build) === family).sort((a, b) => b.age - a.age);
    return best ? [{ build: best.build, value: (n.get(family) ?? 0) / share + (i ? 0.01 * i : 0) }] : [];
  }).sort((a, b) => a.value - b.value);
  // no row of the same quarter because it is the only one with a place
  return list.filter((w) => w.value <= list[0].value + AHEAD).map((w) => w.build);
}

const sectionOf = (build: string, { x, y, side, lane }: Plot): Section => {
  const b = landAt(START, { x, y }, side);
  return { what: "quarter", path: PAVING, roads: chains(lane), width: 1, quarter: { build, x, y, corners: [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }] } };
};

export interface City {
  ask: PlanAsk;
  plan: StreetPlan;
  ground: StreetGround;
  /** The streets one can walk to from the totem, as they stand. */
  joined: ReadonlySet<string>;
  worth(t: Tile): number;
  /** The patches known. */
  patches?: PatchPlan;
}

/** The places for a quarter of this build, the best first; `tight`: on less than its full ground. `road`: the street to lay first, toward its patch; `shut`: those that cannot be begun; `along`: with the doors on these new tiles of street only. */
export function placesFor(build: string, { ask, plan, ground, joined, worth, patches }: City, tight = false, shut: ReadonlySet<number> = new Set(), along?: readonly Tile[]): { sections: Section[]; road?: number } {
  const lands = ask.compact ? ask.quarters.map(livingLand) : landsOf(ask), out: Section[] = [], alone = ask.want.do === "auto", mines = isMine(build);
  for (const [i, road] of along ? [] : plan.roads.entries()) {
    if (road.patch.need.quarter !== build || !road.camp.plot) continue;
    // a long road to a far patch: only when he is asked
    if (alone && road.away > FAR || shut.has(i)) continue;
    const { plot } = road.camp;
    if (plan.streets.some((s) => s.road === i)) return { sections: [], road: i };
    if ([...joined].some((k) => far(tile(k), plot) <= 14)) out.push(sectionOf(build, plot));
  }
  const next = new Set(plan.streets.slice(0, SOON).flatMap((s) => s.tiles).map((t) => keyOf(t.x, t.y)));
  // the ways out of the city stay open, unless nothing else is left
  const open = new Set([...plan.ways.flatMap((w) => w.corridor), ...plan.kept].map((t) => keyOf(t.x, t.y)));
  const standing = new Set([...ask.paths.map(([k]) => k), ...(along ?? []).map((t) => keyOf(t.x, t.y))]), reserved = new Set(plan.reserved.map((t) => keyOf(t.x, t.y))), camps = plan.roads.flatMap((r) => r.camp.plot ? [r.camp.plot.land] : []);
  // room is left about the deposits for the mines to come
  const off = alone && !mines ? groundOf(offSeams(ask).land).free : ground.free;
  const free = (x: number, y: number) => off(x, y) && ground.free(x, y) && !reserved.has(keyOf(x, y));
  const ores = mines ? (alone ? toDig(ask).map((d) => d.tiles) : ask.needs.filter((n) => n.quarter === build && n.age <= ask.age).map((n) => minesLeft(ask, n))).filter((l) => l.length) : [];
  // the pickers stand where there is much to take, never where there is nothing
  const needs = patches && familyOf(build) === "harvest" ? ask.needs.filter((n) => n.quarter === build && n.age <= ask.age) : [];
  const yields = (p: Plot): number => {
    const b = landAt(START, p, p.side);
    return needs.reduce((sum, need) => {
      const n = groundFor(patches!.patches, need, b)?.length ?? 0;
      return sum + Math.min(1, n / (FULL * need.n));
    }, 0);
  };
  // a compact city: no quarter is shut in before its medium size
  const claims = ask.compact ? ask.quarters.flatMap((q) => q.claim ? [q.claim] : []) : [];
  const built = new Set([...claims.flatMap((c) => c.from.map((t) => keyOf(t.x, t.y))), ...standing]);
  const room = (p: Plot): boolean => !ask.compact || mines || leavesRoom(claims, claimOf(build, p), (x, y, c) =>
    !built.has(keyOf(x, y)) && offStreets((k) => standing.has(k), x, y) && ground.free(x, y) && Math.abs(ground.level(x, y) - ground.level(c.x, c.y)) <= GROW_GAP);
  // the town is one piece: a full plot far from it is worth less than a smaller one against it
  if (ask.compact && !along && !needs.length && !mines) {
    const mine = ask.quarters.filter((q) => ofTown(q.build)).map(livingLand), [first] = ask.hall;
    // the square round the camp counts as a neighbour (mayor/land.ts, `PLAZA`)
    const town = [box(first.x - 13, first.x + 7, first.y - 13, first.y + 7), ...mine];
    const kept = [...mine.map(crowded), ...ask.quarters.filter((q) => !ofTown(q.build)).map(livingLand), ...camps];
    const laidOn = new Set(ask.paths.map(([k]) => k)), wet = (x: number, y: number) => !!ground.water?.(x, y) && !laidOn.has(keyOf(x, y));
    for (const laid of [[standing, next, open], [standing]]) {
      const found = (tight ? [TIGHT] : [likely(build, BOXES[build] ?? BIG), TIGHT]).flatMap((size) => {
        const list: { plot: Plot; value: number }[] = [];
        for (const plot of plotsAlong({
          size: edged(size), along: [...joined].map(tile), street: (x, y) => laid.some((k) => k.has(keyOf(x, y))),
          kept, ground: { ...ground, free }, worth, climb: followsGround(build) ? undefined : GROW_GAP,
        })) {
          const land = landAt(size, plot, plot.side), mid = { x: (land.x0 + land.x1) / 2, y: (land.y0 + land.y1) / 2 };
          list.push({ plot, value: worth(mid) + misfit(town, land, wet) + (size === TIGHT ? SHORT_OF : 0) });
          if (list.length >= LOOKED) break;
        }
        return list;
      }).sort((a, b) => a.value - b.value);
      let best: number | undefined;
      for (const { plot, value } of found) {
        if (out.length >= PLOTS || value > (best ?? value) + ALIKE) break;
        if (!room(plot)) continue;
        best ??= value;
        if (!out.some((s) => within(landAt(START, s.quarter!), plot.x, plot.y))) out.push(sectionOf(build, plot));
      }
      if (out.length) break;
    }
    return { sections: out };
  }
  const rich: { plot: Plot; value: number }[] = [];
  for (const laid of [[standing, next, open], [standing]]) for (const p of out.length ? [] : plotsAlong({
    size: edged(tight ? TIGHT : ask.compact ? likely(build, BOXES[build] ?? BIG) : BOXES[build] ?? BIG), along: along ?? [...joined].map(tile), street: (x, y) => laid.some((k) => k.has(keyOf(x, y))),
    kept: [...lands, ...camps], ground: { ...ground, free }, worth, climb: followsGround(build) ? undefined : GROW_GAP,
  })) {
    if (mines) {
      // along the streets that stand: beside a deposit or nowhere, the one with two before the others
      const dug = ores.filter((l) => l.some((t) => near(t, p, DIGS))).length;
      if (dug) rich.push({ plot: p, value: TAKES * dug - worth(p) });
      if (rich.length >= LOOKED) break;
      continue;
    }
    if (needs.length) {
      const n = yields(p);
      if (n) rich.push({ plot: p, value: TAKES * n - worth(p) });
      if (rich.length >= LOOKED) break;
      continue;
    }
    if (out.length >= PLOTS) break;
    if (!out.some((s) => within(landAt(START, s.quarter!), p.x, p.y)) && room(p)) out.push(sectionOf(build, p));
  }
  for (const { plot } of rich.sort((a, b) => b.value - a.value)) {
    if (out.length >= PLOTS) break;
    if (!out.some((s) => within(landAt(START, s.quarter!), plot.x, plot.y)) && room(plot)) out.push(sectionOf(build, plot));
  }
  return { sections: out };
}
const tile = (k: string): Tile => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};
