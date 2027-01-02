/** The way between stations as the page shows it: the search of the trains, with no train in the way. Pure. */
import { findWay, lineOf, platformsOf } from "./way.ts";
import type { Mono, MonoOrder, MonoStation } from "./types.ts";

const NOTHING = new Set<string>();
const KNOWN = new WeakMap<Mono["track"], { signals: Mono["signals"]; of: Map<string, string[] | null> }>();

const middle = (station: MonoStation): string => {
  const line = lineOf(station);
  return line[Math.floor(line.length / 2)];
};

/**
 * Tile keys from the middle of station `from` to the middle of station `to`, by the shortest way over any of their
 * platforms; a train leaves by either end. Null: there is no way. Cached as `sections` (net.ts).
 */
export function stationRoute(mono: Mono, from: number, to: number): string[] | null {
  if (from === to) return null;
  const starts = platformsOf(mono, from), ends = platformsOf(mono, to);
  let known = KNOWN.get(mono.track);
  if (known?.signals !== mono.signals) KNOWN.set(mono.track, known = { signals: mono.signals, of: new Map() });
  // a station may be removed or built while the track stays
  const id = [starts, ends].map((list) => list.map((s) => `${s.kind}${s.x},${s.y},${s.turn}`).join(";")).join("|");
  let way = known.of.get(id);
  if (way !== undefined) return way;
  way = null;
  for (const a of starts) {
    const start = middle(a);
    for (const b of ends) {
      const found = findWay(mono, start, undefined, b, NOTHING);
      if (!found) continue;
      const stop = found.path.indexOf(middle(b)), keys = [start, ...found.path.slice(0, stop + 1)];
      if (stop >= 0 && (!way || keys.length < way.length)) way = keys;
    }
  }
  known.of.set(id, way);
  return way;
}

/** One leg a stop, to the next one, the last back to the first. */
export const lineRoute = (mono: Mono, orders: MonoOrder[]): (string[] | null)[] =>
  orders.map((o, i) => stationRoute(mono, o.station, orders[(i + 1) % orders.length].station));
