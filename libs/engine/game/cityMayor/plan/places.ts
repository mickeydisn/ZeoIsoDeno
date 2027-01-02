/**
 * Where a quarter goes: on the ground of a patch of resources at the end of its road (../../streets/roads.ts), or at the
 * best plot along the streets that stand (../../streets/plots.ts). Pure.
 */
import { GROW_GAP } from "../../growing/land.ts";
import { BIG, BOXES } from "../../mayor/place/landConfig.ts";
import { followsGround } from "../../quarters/heights.ts";
import { groundFor } from "../../streets/camps.ts";
import type { StreetPlan } from "../../streets/plan.ts";
import { box, landAt, type Plot, plotsAlong, within } from "../../streets/plots.ts";
import type { PatchPlan } from "../../streets/roads.ts";
import { far, keyOf, type StreetGround, type Tile } from "../../streets/tiles.ts";
import { PAVING } from "../day/free.ts";
import { TUNE } from "../tune.ts";
import type { Section } from "../types.ts";
import { chains } from "./chains.ts";
import { groundOf, offSeams, type PlanAsk } from "./ground.ts";
import { claimOf, leavesRoom, offStreets } from "./room.ts";
import { crowded, edged, familyOf, isMine, landsOf, likely, livingLand, misfit, ofTown, START, TIGHT } from "./town.ts";
import { minesLeft, near, toDig } from "./wanted.ts";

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
  const tune = TUNE.playerPlace, lands = ask.compact ? ask.quarters.map(livingLand) : landsOf(ask), out: Section[] = [], alone = ask.want.do === "auto", mines = isMine(build);
  for (const [i, road] of along ? [] : plan.roads.entries()) {
    if (road.patch.need.quarter !== build || !road.camp.plot) continue;
    // a long road to a far patch: only when he is asked
    if (alone && road.away > tune.far || shut.has(i)) continue;
    const { plot } = road.camp;
    if (plan.streets.some((s) => s.road === i)) return { sections: [], road: i };
    if ([...joined].some((k) => far(tile(k), plot) <= tune.plot)) out.push(sectionOf(build, plot));
  }
  const next = new Set(plan.streets.slice(0, tune.soon).flatMap((s) => s.tiles).map((t) => keyOf(t.x, t.y)));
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
      return sum + Math.min(1, n / (tune.full * need.n));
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
          list.push({ plot, value: worth(mid) + misfit(town, land, wet) + (size === TIGHT ? tune.shortOf : 0) });
          if (list.length >= tune.looked) break;
        }
        return list;
      }).sort((a, b) => a.value - b.value);
      let best: number | undefined;
      for (const { plot, value } of found) {
        if (out.length >= tune.plots || value > (best ?? value) + tune.alike) break;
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
      const dug = ores.filter((l) => l.some((t) => near(t, p, tune.digs))).length;
      if (dug) rich.push({ plot: p, value: tune.takes * dug - worth(p) });
      if (rich.length >= tune.looked) break;
      continue;
    }
    if (needs.length) {
      const n = yields(p);
      if (n) rich.push({ plot: p, value: tune.takes * n - worth(p) });
      if (rich.length >= tune.looked) break;
      continue;
    }
    if (out.length >= tune.plots) break;
    if (!out.some((s) => within(landAt(START, s.quarter!), p.x, p.y)) && room(p)) out.push(sectionOf(build, p));
  }
  for (const { plot } of rich.sort((a, b) => b.value - a.value)) {
    if (out.length >= tune.plots) break;
    if (!out.some((s) => within(landAt(START, s.quarter!), plot.x, plot.y)) && room(plot)) out.push(sectionOf(build, plot));
  }
  return { sections: out };
}
const tile = (k: string): Tile => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};
