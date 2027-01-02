/** The way between stations shown to the player (mono/route.ts). */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { lineRoute, stationRoute } from "../mono/route.ts";
import type { Mono, MonoStation, MonoTile, Side } from "../mono/types.ts";

const tile = (...sides: Side[]): MonoTile => ({ h: 0, links: sides.reduce((m: number, s) => m | 1 << s, 0) });
const stop = (id: number, x: number, y: number, more: Partial<MonoStation> = {}): MonoStation =>
  ({ id, kind: "stop", x, y, turn: 0, of: 1, level: 0, name: `S${id}`, ...more });
const order = (station: number) => ({ station, take: "none" as const, drop: false, until: "done" as const });
const row = (y: number, from: number, to: number) =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [`${from + i},${y}`, tile(0, 2)]));
const mono = (track: Mono["track"], stations: MonoStation[], signals: Mono["signals"] = {}): Mono =>
  ({ track, stations, signals, trains: [], lines: [] });

Deno.test("a line between two stations goes there and back", () => {
  const m = mono(row(0, 0, 9), [stop(1, 0, 0), stop(2, 8, 0)]);
  assertEquals(stationRoute(m, 1, 2), ["1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0"]);
  const legs = lineRoute(m, [order(1), order(2)]);
  assertEquals(legs.length, 2);
  assertEquals([legs[1]![0], legs[1]!.at(-1)], ["9,0", "1,0"]);
});

Deno.test("no track between two stations: no way", () => {
  const m = mono({ ...row(0, 0, 3), ...row(0, 6, 9) }, [stop(1, 0, 0), stop(2, 8, 0)]);
  assertEquals(stationRoute(m, 1, 2), null);
});

Deno.test("one-way signals let a way through one way only", () => {
  const m = mono(row(0, 0, 9), [stop(1, 0, 0), stop(2, 8, 0)], { "4,0": { kind: "path", side: 0 } });
  assert(stationRoute(m, 1, 2));
  assertEquals(stationRoute(m, 2, 1), null);
});

Deno.test("any platform of a station counts", () => {
  // the first platform of station 2 is on a track of its own, its second one on the line
  const m = mono({ ...row(0, 0, 9), ...row(5, 8, 9) }, [stop(1, 0, 0), stop(2, 8, 5), stop(3, 8, 0, { with: 2 })]);
  assertEquals(stationRoute(m, 1, 2)?.at(-1), "9,0");
});
