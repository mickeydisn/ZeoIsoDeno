/**
 * The power as the mayor counts it. Engines, power plants and poles are only pieces of quarters: steam stays in the
 * quarter that makes it, the current goes from pole to pole and to every quarter with a tile in reach of one.
 */
import type { GrowKind } from "../../growTypes.ts";
import type { GameState, Placed, Point } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** Poles that touch, the quarters in their reach, and what is left of their current once all have theirs. */
export interface Net {
  poles: Point[];
  hosts: Set<number>;
  spare: number;
}

const kept = new WeakMap<GameState, Net[]>();

/** The electric networks of the city. */
export function nets(p: Hands): Net[] {
  let list = kept.get(p.s);
  if (list) return list;
  list = [];
  const poles = p.s.placed.flatMap((q) => {
    const pole = q.built ? p.def(q.build).pole : undefined;
    return pole ? [{ at: middle(q), radius: pole.radius }] : [];
  });
  while (poles.length) {
    const net = poles.splice(0, 1);
    for (let i = 0; i < net.length; i++) for (const x of [...poles]) if (far(x.at, net[i].at) <= x.radius + net[i].radius) net.push(...poles.splice(poles.indexOf(x), 1));
    const reached = p.s.placed.filter((q) => q.grow && q.cells.some((c) => net.some((x) => far(x.at, c) <= x.radius)));
    list.push({ poles: net.map((x) => x.at), hosts: new Set(reached.map((q) => q.id)), spare: reached.reduce((n, q) => n + balance(p, q, "electric"), 0) });
  }
  kept.set(p.s, list);
  return list;
}

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (q: Placed): Point => ({ x: q.cells.reduce((n, c) => n + c.x + 0.5, 0) / q.cells.length, y: q.cells.reduce((n, c) => n + c.y + 0.5, 0) / q.cells.length });

export const powerOf = (p: Hands, k: GrowKind) => k.gives?.work ? p.def(k.gives.work.build).power : undefined;

/** What the blocks of this quarter give of this power, less what they ask for: those that stand and those ordered. */
export function balance(p: Hands, q: Placed, grid: string): number {
  return p.def(q.build).grows!.kinds.reduce((n, k) => {
    const power = powerOf(p, k);
    return power?.grid === grid ? n + ((power.gives ?? 0) - (power.needs ?? 0)) * p.quarters.count(q, k.id) : n;
  }, 0);
}

/**
 * What must come before this machine in this quarter: the block that makes its power; `dark`: no block of this quarter
 * makes it and no pole brings it; null: nothing, there is power enough.
 */
export function source(p: Hands, q: Placed, kind: GrowKind): GrowKind | "dark" | null {
  const power = powerOf(p, kind);
  if (!power?.needs || balance(p, q, power.grid) >= power.needs) return null;
  if (power.grid === "electric" && nets(p).some((n) => n.hosts.has(q.id) && n.spare >= power.needs!)) return null;
  return p.def(q.build).grows!.kinds.find((k) => powerOf(p, k)?.gives && powerOf(p, k)!.grid === power.grid) ?? "dark";
}

/** The engines that turn for the machines of this quarter: its own, and for the current those of all it is joined to. */
export function enginesOf(p: Hands, home: number, grid: string): Placed[] {
  const near = grid === "electric" ? new Set([home, ...nets(p).filter((n) => n.hosts.has(home)).flatMap((n) => [...n.hosts])]) : new Set([home]);
  return p.s.placed.filter((q) => q.built && near.has(q.part?.of ?? -1) && p.def(q.build).power?.gives && p.def(q.build).power!.grid === grid);
}

/** What the engines of this machine have run out of: they stand, but give nothing. Undefined: they have some, or there is none. */
export function cold(p: Hands, machine: Placed): string | undefined {
  const power = p.def(machine.build).power, home = machine.part?.of;
  if (!power?.needs || home === undefined) return;
  const engines = enginesOf(p, home, power.grid);
  const out = engines.map((q) => p.def(q.build).power!.fuel?.item).filter((item, i) => item && !engines[i].input.some((x) => x.id === item && x.n > 0));
  return out.length && out.length === engines.length ? out[0] : undefined;
}
