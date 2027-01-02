/** Where the ride of « Les Foyers » should go next, and the arrow on the ground that leads there. Pure. */
import type { Drive } from "../foundry/drive.ts";
import { dirOf, farOf, freeSections, openCell } from "../foundry/ground.ts";
import { frontOf } from "../foundry/sections.ts";
import { type Goal, trace, type Way, wayOf } from "../foundry/trace.ts";
import { heading } from "../foundry/track.ts";
import type { Dir, Section } from "../foundry/types.ts";
import { cellsOf, type Errand, isFigure, type Spot, THRILLS, trainOf, type Trip } from "./loop.ts";
import { riddenOf } from "./rides.ts";
import { beside, type Town } from "./town.ts";

/** The stops the next errands want: where to take, or to set down what is aboard. */
export const wantedOf = (errands: readonly Errand[], trip: Trip, day: number): Spot[] =>
  [...new Set(errands.filter((e) => e.day <= day && !trip.done.has(e.id) && (!e.after || trip.done.has(e.after))).map((e) => trip.why.get(e.id)?.startsWith("À bord") ? e.to : e.from))];

/** The arrow, and what it leads to (none: back to the rest of the track). */
export interface Arrow { way: Way; to?: Spot | Section }
/** From the end of the track, or from the cursor where it was cut or is finished. `asks`: the attractions the order wants. Undefined: there is nothing left to do. */
export function arrowOf(t: Town, drive: Drive, errands: readonly Errand[], trip: Trip, day: number, asks: number, toward?: Spot | Section): Arrow | undefined {
  const { plant: p } = t, k = trainOf(t), at = k && (drive.track === k && (drive.tail || k.to) ? drive.at : k.path.length - 1);
  const from = k ? k.path[at!].cell : p.ports[t.out].cell, d = !k ? undefined : at === k.path.length - 1 ? heading(p, k) : dirOf(p.grid, from, k.path[at! + 1].cell) as Dir;
  const on = riddenOf(p, k?.path), free = freeSections(p), wanted = wantedOf(errands, trip, day), aboard = errands.filter((e) => trip.why.get(e.id)?.startsWith("À bord"));
  // (the team wants its figures on the way: an attraction before its stop)
  const bored = aboard.filter((e) => e.trait === "frisson" && k!.path.slice((trip.acts.find((a) => a.errand === e && a.what === "load")?.k ?? 0) + 1).filter((q) => isFigure(q.make)).length < THRILLS);
  // (not with what a figure would break, or while a meal cools)
  const rides = (on.size < asks || bored.length) && !aboard.some((e) => e.trait === "fragile" || e.trait === "chaud") ? free : [];
  // (the last attraction is kept for a team still to be taken aboard)
  const kept = free.length === 1 && errands.some((e) => e.trait === "frisson" && !aboard.includes(e) && wanted.includes(e.from));
  /** What cannot wait comes before the nearest; the team while it is bored, then the way out, come last. */
  const turn = (to: Spot | Section): number => aboard.some((e) => e.trait === "chaud" && e.to === to) ? -1000 : to === "out" ? 1000 : bored.some((e) => e.to === to) ? 500 : kept && typeof to === "object" ? 300 : 0;
  const open = (c: number) => openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c);
  const goals = (to: Spot | Section): Goal[] => typeof to === "object" ? [{ cell: frontOf(p, to), on: to.first }]
    : to === "out" ? [{ cell: p.ports[t.in].cell, on: p.ports[t.in].toward }]
    : to === "in" ? [] : [...new Set(cellsOf(t, to).flatMap((c) => beside(p.grid, c)))].filter(open).map((cell) => ({ cell }));
  const show = (to: Spot | Section): Arrow | undefined => {
    const all = goals(to), got = trace(p, from, d, all);
    return got && { way: wayOf(p, got), to };
  };
  if (toward !== undefined && (typeof toward === "object" ? !on.has(toward.id) : wanted.includes(toward))) return show(toward);
  const near = (to: Spot | Section) => Math.min(...goals(to).map((g) => farOf(p.grid, from, g.cell)));
  for (const to of [...wanted, ...rides].map((to) => ({ to, n: near(to) + turn(to) })).sort((a, b) => a.n - b.n)) {
    const got = show(to.to);
    if (got) return got;
  }
  if (wanted.length || rides.length) return undefined;
  if (!k?.to && !drive.tail) return show("out");
  const back = drive.tail?.path[0].cell, home = back === undefined ? undefined : trace(p, from, d, [{ cell: back }]);
  return home && { way: wayOf(p, home) };
}
