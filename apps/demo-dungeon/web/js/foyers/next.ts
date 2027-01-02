/** Where the ride of « Les Foyers » should go next, and the line on the ground that leads there. Pure. */
import type { Drive } from "../foundry/drive.ts";
import { farOf, freeSections, openCell } from "../foundry/ground.ts";
import { frontOf } from "../foundry/sections.ts";
import { type Goal, startAt, type Trace, trace, type Way } from "../foundry/trace.ts";
import type { Section, Track } from "../foundry/types.ts";
import { cellsOf, type Errand, isFigure, nearestOf, nearOf, SEATS, type Spot, THRILLS, trainOf, type Trip } from "./loop.ts";
import { riddenOf } from "./rides.ts";
import { beside, type Town } from "./town.ts";

/** The stops the next errands want: where to take, or to set down what is aboard; when the train is full, only this. */
export const wantedOf = (errands: readonly Errand[], trip: Trip, day: number): Spot[] => {
  const left = errands.filter((e) => e.day <= day && !trip.done.has(e.id) && (!e.after || trip.done.has(e.after)) && spoilt(trip, e) < TWICE), on = left.filter((e) => isOn(trip, e));
  return [...new Set((on.length < SEATS ? left : on).map((e) => on.includes(e) ? e.to : e.from))];
};
/** Lost so often, it is not for the line to go round again: the way already laid must be made quicker, or gentler. */
const TWICE = 2;
const spoilt = (trip: Trip, e: Errand): number => trip.acts.filter((a) => a.errand === e && a.what === "spoilt").length;
const isOn = (trip: Trip, e: Errand): boolean => !!trip.why.get(e.id)?.startsWith("À bord");
/** Places of a finished track a detour is tried from. */
const TRIES = 6;
/** Sides of a stop tried, when from the first the track could go no further. */
const CORNERS = 3;
/** The line, and what it leads to (none: back to the rest of the track). */
export interface Arrow { way: Way; /** The height on each tile but the last one of a stop. */ hs: number[]; to?: Spot | Section }
/**
 * From the end of the track, from the cursor where it was cut, or, once it is finished, from where a detour would best begin.
 * `trip`: of the track as it lies (`laid`). `asks`: the attractions the order wants. Undefined: there is nothing left to do.
 */
export function arrowOf(t: Town, drive: Drive, errands: readonly Errand[], trip: Trip, day: number, asks: number, toward?: Spot | Section): Arrow | undefined {
  const { plant: p } = t, k = trainOf(t), at = k && (drive.track === k && (drive.tail || k.to) ? drive.at : k.path.length - 1);
  // (before there is a track: as it would begin)
  const door = p.ports[t.out].cell, as: Track = k ?? { id: -1, from: { port: t.out }, path: [{ cell: door, h: p.grid.level[door], make: "belt" }], riders: [], stuck: "", stuckAt: 0 };
  const from = as.path[at ?? 0].cell, over = !!k?.to && at === k.path.length - 1;
  /** Where it may begin, for this aim: nothing can be laid past the way out, nor where a finished track leaves no room for a detour. */
  const starts = (to: Spot | Section): number[] => [...(over ? [] : [at ?? 0]), ...(k?.to ? nearOf(t, to).filter((i) => i && i < k.path.length - 1 && k.path[i].make === "belt" && k.path[i].fixed === undefined).slice(0, TRIES) : [])];
  const on = riddenOf(p, k?.path), free = freeSections(p), wanted = wantedOf(errands, trip, day), aboard = errands.filter((e) => isOn(trip, e));
  // (the team wants its figures on the way: an attraction before its stop)
  const bored = aboard.filter((e) => e.trait === "frisson" && k!.path.slice((trip.acts.find((a) => a.errand === e && a.what === "load")?.k ?? 0) + 1).filter((q) => isFigure(q.make)).length < THRILLS);
  // (not with what a figure would break, or while a meal cools)
  const rides = (on.size < asks || bored.length) && !aboard.some((e) => e.trait === "fragile" || e.trait === "chaud") ? free : [];
  // (the last attraction is kept for a team still to be taken aboard)
  const kept = free.length === 1 && errands.some((e) => e.trait === "frisson" && !aboard.includes(e) && wanted.includes(e.from));
  /** What cannot wait comes before the nearest; then the attractions, unless the team waits for one; the team while it is bored, then the way out, come last. */
  const turn = (to: Spot | Section): number => aboard.some((e) => e.trait === "chaud" && e.to === to) ? -1000 : to === "out" ? 1000 : bored.some((e) => e.to === to) ? 500 : typeof to === "object" ? kept ? 300 : bored.length ? 0 : 200 : 0;
  const open = (c: number) => openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c);
  const goals = (to: Spot | Section): Goal[] => typeof to === "object" ? [{ cell: frontOf(p, to), on: to.first, h: to.path[0].h, off: 1 }]
    : to === "out" ? [{ cell: p.ports[t.in].cell, on: p.ports[t.in].toward, h: p.grid.level[p.ports[t.in].cell] }]
    : to === "in" ? [] : [...new Set(cellsOf(t, to).flatMap((c) => beside(p.grid, c)))].filter(open).map((cell) => ({ cell }));
  /** Whether, once laid as far as there, the track can still go on to the way out, or come back to the rest of itself. */
  const goesOn = (i: number, got: Trace, to: Spot | Section): boolean => {
    if (to === "out") return true;
    const way = got.cells.slice(1).map((cell, n) => ({ cell, h: got.hs[n + 1], make: "belt" as const }));
    const then: Track = { ...as, to: undefined, path: [...as.path.slice(0, i + 1), ...way, ...(typeof to === "object" ? to.path : [])] }, q = { ...p, tracks: [...p.tracks.filter((o) => o !== k), then] };
    const rest = k?.to ? k.path.slice(i + 1) : drive.tail?.path ?? [], home = rest.filter((o) => o.make === "belt" && o.fixed === undefined).map((o): Goal => ({ cell: o.cell, h: o.h }));
    return !!trace(q, startAt(q, then), home.length ? home : goals("out"));
  };
  const show = (to: Spot | Section): Arrow | undefined => {
    for (const i of starts(to)) {
      const s = startAt(p, as, i);
      let all = goals(to), got = trace(p, s, all);
      // (never into a corner: on the other side of the stop, or not at all)
      for (let n = 0; got && !goesOn(i, got, to); n++) {
        const end = got.cells.at(-1)!;
        all = n < CORNERS ? all.filter((g) => g.cell !== end) : [], got = trace(p, s, all);
      }
      if (!got) continue;
      // (onto the stop itself, or into the attraction: one sees which it is)
      const end = got.cells.at(-1)!, onto = typeof to === "object" ? to.path[0].cell : typeof to === "number" ? cellsOf(t, to).find((c) => farOf(p.grid, c, end) === 1) : undefined;
      return { way: onto === undefined ? got.cells : [...got.cells, onto], hs: got.hs, to };
    }
  };
  if (toward !== undefined && (typeof toward === "object" ? !on.has(toward.id) : wanted.includes(toward))) {
    const got = show(toward);
    if (got) return got;
  }
  const near = (to: Spot | Section) => Math.min(...goals(to).map((g) => farOf(p.grid, over ? k.path[nearestOf(t, to)!].cell : from, g.cell)));
  for (const to of [...wanted, ...rides].map((to) => ({ to, n: near(to) + turn(to) })).sort((a, b) => a.n - b.n)) {
    const got = show(to.to);
    if (got) return got;
  }
  // (what is left cannot be got to from here: once the track is whole, a detour will)
  if (!k?.to && !drive.tail) return show("out");
  if (wanted.length || rides.length) return undefined;
  const back = drive.tail?.path[0], home = back && trace(p, startAt(p, as, at), [{ cell: back.cell, h: back.h }]);
  return home && { way: home.cells, hs: home.hs };
}
