/** The mayor and the power: an engine for the machines that stand without, and the current brought beside the quarters that make none. */
import type { BuildDef, Placed } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Hands } from "../act/hands.ts";
import { balance, nets, powerOf, source } from "../place/currents.ts";
import { allWays, gatesOf, type Way, waysTo } from "../place/gates.ts";
import { dist } from "../../common.ts";
import { HABITS } from "../know/habits.ts";

/** The blocks that make this power, the poles that carry it. */
const makers = (p: Hands, grid: string): Way[] => allWays(p.rules).filter((w) => powerOf(p, w.kind)?.gives && powerOf(p, w.kind)!.grid === grid && gatesOf(p, w));
const poleOf = (p: Hands, grow: BuildDef) => grow.grows!.kinds.find((k) => k.gives?.work && p.def(k.gives.work.build).pole);

/** The quarters whose machines ask for more than they are given, with how much lacks. */
export function short(p: Hands): { q: Placed; grid: string; lacks: number }[] {
  const out: { q: Placed; grid: string; lacks: number }[] = [];
  for (const q of p.s.placed) {
    if (!q.grow?.grown.length || p.land.isOutpost(q)) continue;
    for (const grid of ["steam", "electric"]) {
      const lacks = -balance(p, q, grid);
      if (lacks > 0 && !(grid === "electric" && nets(p).some((n) => n.hosts.has(q.id) && n.spare >= 0))) out.push({ q, grid, lacks });
    }
  }
  return out.sort((a, b) => b.lacks - a.lacks);
}

/** What the machines that stand lack: the engine in their quarter, else the current from the next one. */
export function* power(p: Hands): Generator<Act | null> {
  for (const { q, grid } of short(p)) {
    const own = makers(p, grid).filter((w) => w.grow.id === q.build);
    if (own.length) yield p.quarters.within(q, own.map((w) => w.kind.id));
    else yield current(p, q.build);
  }
}

/**
 * Current for machines whose quarter makes none (`build`: a laboratory): a pole and a plant in the quarter beside one of
 * theirs; else one of theirs beside a pole; else a new quarter with its plant by them. Null: it is under way, or there is no way.
 */
export function current(p: Hands, build: string): Act | null {
  const ways = makers(p, "electric").filter((w) => poleOf(p, w.grow)), users = p.quarters.of(build), way = ways[0];
  if (!way) return null;
  const gates = gatesOf(p, way)!, pole = poleOf(p, way.grow)!, poles = gatesOf(p, { grow: way.grow, kind: pole });
  if (gates.length) return { do: "study", gates };
  if (!poles || poles.length) return poles ? { do: "study", gates: poles } : null;
  const plants = p.quarters.of(way.grow.id), gap = (a: Placed) => Math.min(Infinity, ...users.map((q) => dist(a, q)));
  // one that has just been founded first: nothing else is decided before it has its pole
  for (const q of [...plants].sort((a, b) => gap(a) - gap(b))) {
    if (!q.built || !q.grow?.grown.length) return { do: "wait", what: `${way.grow.id} stands` };
    for (const kind of [pole.id, way.kind.id]) {
      if (p.quarters.count(q, kind)) continue;
      const act = p.quarters.within(q, [kind]);
      if (act) return act;
    }
  }
  // (nor before that pole stands: until then the city looks as dark as before, and would found plant after plant)
  const rising = plants.find((q) => p.quarters.count(q, pole.id) && (q.grow!.order || p.s.placed.some((x) => x.part?.of === q.id && !x.built)) && !p.s.placed.some((x) => x.part?.of === q.id && x.built && p.def(x.build).pole));
  if (rising) return { do: "wait", what: `${way.grow.id} grows` };
  const lit = nets(p).filter((n) => n.spare > 0);
  // (a pole reaches a few tiles only: the new quarter starts within them)
  const all = lit.flatMap((n) => n.poles), fresh = all.filter((at) => !p.quarters.unlit.has(`${build} ${at.x},${at.y}`));
  if (fresh.length && users.length < 2 * HABITS.lever.plants && users.every((q) => q.built && p.quarters.units(q) >= 2 && !q.rise)) return p.quarters.place(p.def(build), undefined, fresh[0], { poles: fresh, radius: p.def(pole.gives!.work!.build).pole!.radius, kinds: p.def(build).grows!.kinds.filter((k) => powerOf(p, k)?.needs && powerOf(p, k)!.grid === "electric").map((k) => k.id) });
  if (fresh.length || !all.length) return plants.length < 2 * HABITS.lever.plants ? p.quarters.place(way.grow, undefined, users[0]) : null;
  // power enough, but no room by any pole: the next plant goes where the ground is open, not beside those that are shut in
  if (plants.length >= 3 * HABITS.lever.plants) return null;
  if (p.quarters.open?.build !== build || p.quarters.open.poles !== all.length) p.quarters.open = { build, poles: all.length, at: p.land.spot(p.def(build), p.land.camp) ?? undefined };
  return p.quarters.place(way.grow, undefined, p.quarters.open.at ?? users[0]);
}

/** A quarter with the power this machine needs and room for it, when none that stands has any. */
export function* warm(p: Hands, def: BuildDef): Generator<Act | null> {
  if (!def.power?.needs) return;
  const ways = waysTo(p.rules, def), grow = ways[0]?.grow;
  yield p.quarters.more(ways, 2);
  if (grow && !makers(p, def.power.grid).some((w) => w.grow.id === grow.id)) yield current(p, grow.id);
  else if (grow && p.quarters.of(grow.id).every((q) => q.built && p.quarters.units(q) >= 2)) yield p.quarters.place(grow);
}

/** A quarter with poles goes rather by one whose machines will need the current of another (a laboratory), as long as none has it. */
export function beside(p: Hands, def: BuildDef): Placed | undefined {
  if (!def.grows || !poleOf(p, def)) return;
  const lit = new Set(nets(p).flatMap((n) => [...n.hosts]));
  const wants = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q) && p.def(q.build).grows!.kinds.some((k) => powerOf(p, k)?.needs && source(p, q, k) === "dark"));
  return wants.some((q) => lit.has(q.id)) ? undefined : wants[0];
}
