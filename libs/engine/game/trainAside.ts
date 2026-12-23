/** A train that stands in the way of another one goes to a free place off that way, and waits there. */
import { tileKey } from "./graph.ts";
import { findRoute, junction, type Net, xyOf } from "./railNet.ts";
import { holds, lengthOf } from "./trains.ts";
import type { Station, Train } from "./trainTypes.ts";

/** The tiles the other trains mean to run to their next stop. */
function waysOfOthers(net: Net, trains: Train[], stations: Station[], me: Train): Set<string> {
  const ways = new Set<string>();
  for (const o of trains) {
    const stop = o.stops.length > 1 ? o.stops[(o.stop + (o.waiting ? 1 : 0)) % o.stops.length] : null;
    const to = stations.find((s) => s.id === stop?.station);
    if (o === me || !to) continue;
    const goal = tileKey(to.x, to.y), head = Math.round(o.at), L = lengthOf(o);
    const on = findRoute(net, o.tiles[head - 1], o.tiles[head], goal) ?? findRoute(net, o.tiles[head - L + 1], o.tiles[head - L], goal);
    for (const k of on ?? []) ways.add(k);
  }
  return ways;
}

/**
 * The nearest place the whole train can stand off the ways of the others, leaving by its head or by
 * its tail: the tiles (its own body first) or null.
 */
function refuge(net: Net, body: string[], free: (k: string) => boolean, off: (k: string) => boolean): string[] | null {
  const L = body.length - 1;
  let level = [body, [...body].reverse()];
  const seen = new Set<string>();
  for (let d = 0; d < 150 && level.length; d++) {
    const next: string[][] = [];
    for (const way of level) {
      const end = way.slice(-(L + 1));
      if (way.length > L + 1 && end.every((k) => off(k) && !junction(net, k))) return way;
      const head = way[way.length - 1], prev = way[way.length - 2];
      for (const k of net.get(head) ?? []) {
        if (k === prev || !free(k) || seen.has(`${head}>${k}`)) continue;
        seen.add(`${head}>${k}`);
        next.push([...way, k]);
      }
    }
    level = next;
  }
  return null;
}

export function stepAside(net: Net, trains: Train[], stations: Station[], t: Train): void {
  // one at a time: the others wait to see what it frees
  if (trains.some((o) => o !== t && (o.aside || o.waited < 0))) return;
  const L = lengthOf(t), head = Math.round(t.at);
  const body = t.tiles.slice(head - L, head + 1);
  const ways = waysOfOthers(net, trains, stations, t);
  if (!body.some((k) => ways.has(k))) return;
  const held = new Set(trains.filter((o) => o !== t).flatMap(holds));
  const free = (k: string) => !held.has(k);
  // never behind a station either: a train there would be shut in by whoever stops at it
  const clear = (k: string) => {
    const { x, y } = xyOf(k);
    return stations.every((s) => Math.abs(s.x - x) + Math.abs(s.y - y) > L);
  };
  // off every way; on a crowded network, at least off the ways of the trains standing on mine
  const blockers = () => waysOfOthers(net, trains.filter((o) => o === t || holds(o).some((k) => t.tiles.includes(k))), stations, t);
  let way = refuge(net, body, free, (k) => !ways.has(k) && clear(k)) ?? refuge(net, body, free, (k) => !ways.has(k));
  if (!way && (t.stuck ?? 0) > 2 * 8) {
    const near = blockers();
    way = refuge(net, body, free, (k) => !near.has(k));
  }
  if (!way) return;
  Object.assign(t, { tiles: way, at: L, clear: L, aside: way[way.length - 1] });
}
