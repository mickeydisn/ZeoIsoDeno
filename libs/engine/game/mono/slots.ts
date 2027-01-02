/** The places of a train, `PLACES` a wagon, each for one stack of one thing: what a stop puts in them. Pure. */
import type { Stack } from "../types.ts";
import { ANY, type MonoOrder, type MonoTrain, PLACES } from "./types.ts";

/** Pieces a place holds. */
export const placeCap = (wagonCap: number): number => Math.max(1, Math.floor(wagonCap / PLACES));

/** What each place of a train of `wagons` is for at this stop, in order: a list shorter than the train starts again. */
export function placesOf(take: MonoOrder["take"], wagons: number): string[] {
  const list = take === "all" ? [ANY] : take === "none" ? [] : take;
  return list.length ? Array.from({ length: wagons * PLACES }, (_, i) => list[i % list.length]) : [];
}

/** The most places `item` may take: its own, and those for anything. */
export const placesFor = (take: MonoOrder["take"], wagons: number, item: string): number => placesOf(take, wagons).filter((x) => x === item || x === ANY).length;

/** May the stop load it? */
export const takes = (take: MonoOrder["take"], item: string): boolean => take === "all" || (Array.isArray(take) && (take.includes(item) || take.includes(ANY)));

/** Does the stop load whatever there is? */
export const takesAny = (take: MonoOrder["take"]): boolean => take === "all" || (Array.isArray(take) && take.includes(ANY));

/** The load of a train, each stack at its place: its own first, then one for anything, then the first one left. */
export function seats(take: MonoOrder["take"], wagons: number, cargo: Stack[]): (Stack | null)[] {
  const out: (Stack | null)[] = Array(wagons * PLACES).fill(null), of = placesOf(take, wagons);
  let rest = [...cargo];
  for (const fits of [(i: number, id: string) => of[i] === id, (i: number) => of[i] === ANY, () => true]) {
    rest = rest.filter((x) => {
      const i = out.findIndex((had, n) => !had && fits(n, x.id));
      if (i >= 0) out[i] = x;
      return i < 0;
    });
  }
  return out;
}

/** The places still free for `item`: none kept for another thing. */
export function freeFor(take: MonoOrder["take"], wagons: number, cargo: Stack[], item: string): number {
  const of = placesOf(take, wagons), at = seats(take, wagons, cargo);
  return of.filter((x, i) => !at[i] && (x === item || x === ANY)).length;
}

/** Room for this item: what is begun, and the places free for it, never those kept for other things. */
export const space = (t: MonoTrain, order: MonoOrder, item: string, cap: number): number =>
  t.cargo.reduce((n, x) => n + (x.id === item ? Math.max(0, cap - x.n) : 0), 0) + freeFor(order.take, t.wagons, t.cargo, item) * cap;
