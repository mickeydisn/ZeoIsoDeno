/** The mayor and the power: an engine for the machines that stand without, and the current brought beside the quarters that make none. */
import type { GrowKind } from "../../growing/types.ts";
import type { BuildDef, Placed, Point } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Hands } from "../act/hands.ts";
import { balance, nets, powerOf, source } from "../place/currents.ts";
import { allWays, gatesOf, type Way, waysTo } from "../place/gates.ts";
import { dist } from "../../common.ts";
import { HABITS } from "../know/habits.ts";

/** Tiles a quarter may still grow to come in reach of a pole. */
const CLOSE = 5;

/** The blocks that make this power, the poles that carry it. */
const makers = (p: Hands, grid: string): Way[] => allWays(p.rules).filter((w) => powerOf(p, w.kind)?.gives && powerOf(p, w.kind)!.grid === grid && gatesOf(p, w));
const poleOf = (p: Hands, grow: BuildDef) => grow.grows!.kinds.find((k) => k.gives?.work && p.def(k.gives.work.build).pole);

/** This piece grows on the side of `to`: the flag of its quarter is put there, as a player would. */
const toward = (p: Hands, act: Act | null, to: readonly Point[]): Act | null => {
  const q = act?.do === "pay" && act.at !== undefined ? p.at(act.at) : undefined;
  if (act?.do !== "pay" || !q) return act;
  const far = (at: Point) => Math.min(...q.cells.map((c) => dist(c, at))), at = [...to].sort((a, b) => far(a) - far(b))[0];
  return {
    ...act,
    *run() {
      p.send({ type: "growFlag", id: q.id, at: { x: Math.round(at.x), y: Math.round(at.y) } });
      return yield* act.run(true);
    },
  };
};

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

/** What the search for a current knows: the machines without, the quarter that makes it and its pole. */
interface Lighting {
  p: Hands;
  /** The build whose machines lack the current (a laboratory). */
  build: string;
  way: Way;
  pole: string;
  radius: number;
  /** The quarters of `build`, and those that make the current. */
  users: Placed[];
  plants: Placed[];
  /** The machines looked for, and whether an age waits for one of them. */
  kinds: GrowKind[];
  awaited: boolean;
}

/** The research to do before a plant and its pole can be had. Null: the pole never can. Undefined: nothing lacks. */
function study(p: Hands, way: Way, pole: GrowKind): Act | null | undefined {
  const gates = gatesOf(p, way)!, poles = gatesOf(p, { grow: way.grow, kind: pole });
  if (gates.length) return { do: "study", gates };
  if (!poles) return null;
  return poles.length ? { do: "study", gates: poles } : undefined;
}

function lightingOf(p: Hands, build: string, users: Placed[], way: Way, pole: GrowKind): Lighting {
  const plants = p.quarters.of(way.grow.id);
  const needy = p.def(build).grows!.kinds.filter((k) => powerOf(p, k)?.needs && powerOf(p, k)!.grid === "electric");
  // the only workshop the age waits for is not stopped by the number of quarters
  const awaited = needy.filter((k) => p.quarters.wanted.has(k.gives!.work!.build) && !users.some((q) => p.quarters.count(q, k.id)));
  const kinds = awaited.length ? awaited : needy, radius = p.def(pole.gives!.work!.build).pole!.radius;
  return { p, build, way, pole: pole.id, radius, users, plants, kinds, awaited: awaited.length > 0 };
}

const dark = ({ p, kinds }: Lighting, q: Placed): boolean => kinds.every((k) => source(p, q, k) === "dark");

/** The plant quarters whose pole can reach this one. */
const near = ({ plants, radius }: Lighting, q: Placed): Placed[] => plants.filter((x) => x.cells.some((c) => q.cells.some((d) => dist(c, d) <= radius)));

/** The plant quarters near a dark one get their pole and their engine; the piece, or the wait for it. */
function equip(l: Lighting, q: Placed): Act | null {
  const { p, way, pole } = l;
  for (const x of near(l, q)) {
    // nothing else is decided before it stands with its pole
    if (!x.built || !x.grow?.grown.length) return { do: "wait", what: `${way.grow.id} stands` };
    for (const kind of [pole, way.kind.id]) {
      const act = p.quarters.count(x, kind) ? null : toward(p, p.quarters.within(x, [kind]), q.cells);
      if (act) return act;
    }
    if (x.grow.order || p.s.placed.some((y) => y.part?.of === x.id && !y.built)) return { do: "wait", what: `${way.grow.id} grows` };
  }
  return null;
}

/** A plant stands with its pole a few tiles too far: the dark quarter grows that way. */
function reachOut(l: Lighting, q: Placed): Act | null {
  const { p, way, radius } = l;
  const poles = near(l, q).filter((x) => p.quarters.count(x, way.kind.id)).flatMap((x) => nets(p).filter((n) => n.hosts.has(x.id) && !n.hosts.has(q.id)).flatMap((n) => n.poles));
  const close = poles.filter((at) => q.cells.some((c) => dist(c, at) <= radius + CLOSE));
  if (!close.length) return null;
  return q.grow?.order ? { do: "wait", what: `${q.build} grows` } : toward(p, p.quarters.stretch(q), close);
}

/** One more plant quarter beside a dark one: only where none stands that reaches it, or the current of its net is all used. */
function newPlant(l: Lighting, q: Placed): Act | null {
  const { p, way, radius, pole } = l;
  // a plant only for a quarter its pole reaches; where one stands there and still does not light it, no more
  const hosted = nets(p).some((n) => n.hosts.has(q.id));
  if (near(l, q).filter((x) => p.quarters.count(x, way.kind.id)).length >= (hosted ? HABITS.lever.plants : 1)) return null;
  if (q.cells.every((c) => p.quarters.unlit.has(`${way.grow.id} ${c.x},${c.y}`))) return null;
  const found = p.quarters.place(way.grow, undefined, q, { poles: q.cells, radius, kinds: [pole, way.kind.id] });
  return found.do === "pay" && p.quarters.missed?.(found) ? null : found;
}

/** What can be done now for a dark quarter. */
const tend = (l: Lighting, q: Placed): Act | null => equip(l, q) ?? reachOut(l, q) ?? newPlant(l, q);

/**
 * The quarter that hosts the machines: those that already wait for current first. Its act, or null when there is
 * nothing to do. Undefined: no quarter can host them, one more is wanted.
 */
function chooseHost(l: Lighting): Act | null | undefined {
  const { p, users, kinds } = l;
  const cures = new Map<Placed, Act | null>();
  const cure = (q: Placed) => (cures.has(q) ? cures : cures.set(q, tend(l, q))).get(q)!;
  const unpowered = short(p).filter((x) => x.grid === "electric").map((x) => x.q.id), waiting = users.filter((q) => unpowered.includes(q.id));
  // a dark quarter nothing can be done for is no host
  const hosts = users.filter((q) => kinds.some((k) => p.quarters.accepts(q, k.id)) && (!dark(l, q) || cure(q))).sort((a, b) => p.quarters.units(a) - p.quarters.units(b));
  if (!waiting.length && hosts.some((q) => !dark(l, q))) return null;
  for (const q of [...waiting, ...hosts]) if (dark(l, q) && cure(q)) return cure(q);
  return hosts.length || (!l.awaited && users.length >= 2 * HABITS.lever.plants) ? null : undefined;
}

/** One more quarter of the machines: by a pole with current to spare if it can, else where it fits and lit afterwards. */
function foundHost({ p, build, way, radius, users, kinds }: Lighting): Act {
  const all = nets(p).flatMap((n) => n.poles);
  if (!users.length && !all.length) return p.quarters.place(way.grow);
  // (a pole reaches a few tiles only: the new quarter starts within them)
  const fresh = nets(p).filter((n) => n.spare > 0).flatMap((n) => n.poles).filter((at) => !p.quarters.unlit.has(`${build} ${at.x},${at.y}`));
  // no such place: the quarter goes where it fits, its plant beside it afterwards
  return p.quarters.place(p.def(build), undefined, fresh[0], fresh.length ? { poles: fresh, radius, kinds: kinds.map((k) => k.id) } : undefined);
}

/**
 * Current for machines whose quarter makes none (`build`: a laboratory). First a dark quarter that would take the
 * machine gets a pole and a plant within reach; when none of theirs takes it any more, one more quarter is founded.
 * Null: it is under way, or there is nothing to do.
 */
export function current(p: Hands, build: string): Act | null {
  const ways = makers(p, "electric").filter((w) => poleOf(p, w.grow)), users = p.quarters.of(build), way = ways[0];
  if (!way) return null;
  const pole = poleOf(p, way.grow)!, research = study(p, way, pole);
  if (research !== undefined) return research;
  const l = lightingOf(p, build, users, way, pole), act = chooseHost(l);
  return act !== undefined ? act : foundHost(l);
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
