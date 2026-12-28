/**
 * The quarters the mayor places: which one the city wants next, and where: on the ground of a patch of resources at the
 * end of its road (../streets/roads.ts), or at the best plot along the streets that stand (../streets/plots.ts). Pure.
 */
import { GROW_GAP } from "../growing.ts";
import { BIG, BOXES, HAMLET } from "../mayor/land.ts";
import { followsGround } from "../quarterHeights.ts";
import { Patches } from "../streets/patches.ts";
import type { StreetPlan } from "../streets/plan.ts";
import { type Box, box, landAt, type Plot, plotsAlong, within } from "../streets/plots.ts";
import type { PatchPlan } from "../streets/roads.ts";
import { far, keyOf, type StreetGround, type Tile } from "../streets/tiles.ts";
import { chains } from "./chains.ts";
import { PAVING } from "./free.ts";
import type { PlanAsk } from "./ground.ts";
import type { Section } from "./types.ts";

/** How far a family may be ahead of the one that lacks most, in shares. */
const AHEAD = 1.5;
/** The ground the start of a quarter takes, its door to the north. */
const START = box(-4, 2, -1, 6);
/** The least ground a quarter may have, when no plot of its full size is left. */
const TIGHT = box(-9, 8, -1, 12);
/** Streets to come whose ground is kept free: the next ones. */
const SOON = 4;
/** Plots given at once: the rules may refuse the first ones. */
const PLOTS = 6;
/** What a city wants, for one of the others: the first of the list comes first. */
const SHARES: [family: string, share: number][] = [["home", 3], ["harvest", 1], ["store", 1], ["craft", 1.5], ["farm", 1], ["research", 1], ["stone", 0.5]];

export const familyOf = (build: string): string => build.replace(/^grow_/, "").replace(/\d+$/, "");
const landOf = (q: Tile & { build: string; side?: number }): Box => landAt(BOXES[q.build] ?? BIG, q, q.side ?? 0);

/** One tile more all round: a quarter does not grow against a street, its gate alone is joined. */
const edged = ({ x0, x1, y0, y1 }: Box): Box => box(x0 - 1, x1 + 1, y0 - 1, y1 + 1);

/** The land the quarters that stand keep. */
export const landsOf = (ask: PlanAsk): Box[] => ask.quarters.map(landOf);

/** The patches known, with what the quarters that stand take already. */
export function patchesOf(ask: PlanAsk, water: (x: number, y: number) => boolean, reach: number): PatchPlan | undefined {
  if (!ask.needs.length) return undefined;
  const patches = new Patches({ needs: ask.needs, centre: ask.hall[0], reach, known: () => true, view: { water, of: (item) => ask.found[ask.needs.find((n) => n.item === item)!.key] ?? [] } });
  const sources = new Set(ask.needs.filter((n) => ask.quarters.some((q) => {
    if (q.build !== n.quarter) return false;
    const b = landAt(START, q, q.side ?? 0);
    return patches.around({ ...n, radius: n.radius + 4 }, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }).length >= n.n;
  })).map((n) => n.key));
  const picks = { land: edged(BOXES.grow_harvest1), start: START, climb: GROW_GAP };
  return { patches, age: ask.age, sources, sizes: { picks, hamlet: { land: HAMLET, start: START, climb: GROW_GAP }, post: () => ({ w: 3, h: 3 }) } };
}

/** The families the city lacks most, the first one first, each with its newest build. */
export function wanted(ask: PlanAsk): string[] {
  const n = new Map<string, number>();
  for (const q of ask.quarters) n.set(familyOf(q.build), (n.get(familyOf(q.build)) ?? 0) + 1);
  const list = SHARES.flatMap(([family, share], i) => {
    if (family === "store" && ask.stocked) return [];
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
}

/** The places for a quarter of this build, the best first; `tight`: on less than its full ground. `road`: the street to lay first, toward its patch. */
export function placesFor(build: string, { ask, plan, ground, joined, worth }: City, tight = false): { sections: Section[]; road?: number } {
  const lands = landsOf(ask), out: Section[] = [];
  for (const [i, road] of plan.roads.entries()) {
    if (road.patch.need.quarter !== build || !road.camp.plot) continue;
    const { plot } = road.camp;
    if (plan.streets.some((s) => s.road === i)) return { sections: [], road: i };
    if ([...joined].some((k) => far(tile(k), plot) <= 14)) out.push(sectionOf(build, plot));
  }
  const next = new Set(plan.streets.slice(0, SOON).flatMap((s) => s.tiles).map((t) => keyOf(t.x, t.y)));
  // the ways out of the city stay open, unless nothing else is left
  const open = new Set([...plan.ways.flatMap((w) => w.corridor), ...plan.kept].map((t) => keyOf(t.x, t.y)));
  const standing = new Set(ask.paths.map(([k]) => k)), reserved = new Set(plan.reserved.map((t) => keyOf(t.x, t.y))), camps = plan.roads.flatMap((r) => r.camp.plot ? [r.camp.plot.land] : []);
  const free = (x: number, y: number) => ground.free(x, y) && !reserved.has(keyOf(x, y));
  for (const shut of [[standing, next, open], [standing]]) for (const p of out.length ? [] : plotsAlong({
    size: edged(tight ? TIGHT : BOXES[build] ?? BIG), along: [...joined].map(tile), street: (x, y) => shut.some((k) => k.has(keyOf(x, y))),
    kept: [...lands, ...camps], ground: { ...ground, free }, worth, climb: followsGround(build) ? undefined : GROW_GAP,
  })) {
    if (out.length >= PLOTS) break;
    if (!out.some((s) => within(landAt(START, s.quarter!), p.x, p.y))) out.push(sectionOf(build, p));
  }
  return { sections: out };
}
const tile = (k: string): Tile => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};
