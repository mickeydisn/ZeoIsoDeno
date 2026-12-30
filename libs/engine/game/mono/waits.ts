/** What the workers of a mine, a harvest or a farm leave at their post for the train, instead of walking it to a reserve. Pure. */
import type { GameState, Placed, Rules } from "../types.ts";
import { placeCap, placesFor } from "./slots.ts";
import type { MonoTrain } from "./types.ts";

/**
 * The pieces of `item` that wait at `post` for a train: what the largest train may load of it, whose line takes them at a stop of
 * its quarter. 0: none does, and they are carried by hand. More than that is carried as if there were no train, so a
 * train that is late or stuck never stops the work.
 */
export function trainRoom(s: GameState, rules: Rules, post: Placed, item: string): number {
  const { mono } = s, set = rules.settings.mono;
  if (!mono?.trains.length || !set || !post.part) return 0;
  const stops = mono.stations.filter((x) => x.kind !== "depot" && x.of === post.part!.of).map((x) => x.id);
  if (!stops.length) return 0;
  const load = (t: MonoTrain) => {
    const line = t.home ? undefined : mono.lines.find((l) => l.id === t.line);
    return Math.max(0, ...(line?.orders ?? []).filter((o) => stops.includes(o.station)).map((o) => placesFor(o.take, t.wagons, item)));
  };
  return Math.max(0, ...mono.trains.map(load)) * placeCap(set.wagonCap);
}
