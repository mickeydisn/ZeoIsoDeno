/** What the workers of a mine, a harvest or a farm leave at their post for the train, instead of walking it to a reserve. Pure. */
import type { GameState, Placed, Rules } from "../types.ts";
import type { MonoTrain } from "./types.ts";

/**
 * The pieces of `item` that wait at `post` for a train: one load of the largest train whose line takes them at a stop of
 * its quarter. 0: none does, and they are carried by hand. More than that is carried as if there were no train, so a
 * train that is late or stuck never stops the work.
 */
export function trainRoom(s: GameState, rules: Rules, post: Placed, item: string): number {
  const { mono } = s, set = rules.settings.mono;
  if (!mono?.trains.length || !set || !post.part) return 0;
  const stops = mono.stations.filter((x) => x.kind !== "depot" && x.of === post.part!.of).map((x) => x.id);
  if (!stops.length) return 0;
  const lines = mono.lines.filter((l) => l.orders.some((o) => stops.includes(o.station) && (o.take === "all" || (Array.isArray(o.take) && o.take.includes(item))))).map((l) => l.id);
  const serves = (t: MonoTrain) => t.line !== undefined && lines.includes(t.line) && !t.home;
  return Math.max(0, ...mono.trains.filter(serves).map((t) => t.wagons)) * set.wagonCap;
}
