/**
 * The test ride of « La Fonderie »: a wagon is sent over a track, as it is now, and what its load feels is measured at each point:
 * speed, weight (in G), push to the side, time in the air, drops. From it: thrill, strength, sickness, and what each parcel brings. Pure.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { BASE, G, type Line, lineOf } from "./speed.ts";
import { isStation } from "./track.ts";
import { type Plant, type Track, turnsOver } from "./types.ts";

/** Above these the load is hurt: to the side, pressed down, thrown up; and the strength above which the thrill is halved. */
export const SIDE = 4, DOWN = 6, UPWARD = -2, STRONG = 12;
/** Half the length of track over which a bend is felt, tiles. */
const WINDOW = 0.45;
/** One point of the ride. `k`: its piece; `z`: height in levels; `down`, `side`: G. */
export interface Felt { k: number; at: number; z: number; v: number; down: number; side: number }
export interface Ride {
  /** The points of the track, with the speed a wagon has at each. */
  line: Line;
  /** Where a wagon stops before the end; then nothing gets there. */
  stops: Line["stops"];
  felt: Felt[];
  /** Tiles a second; seconds; tiles. */
  top: number;
  mean: number;
  seconds: number;
  long: number;
  /** G: the most pressed down, the most thrown up, the most to a side. */
  down: number;
  up: number;
  side: number;
  /** Seconds with almost no weight. */
  air: number;
  /** Falls of two levels or more; the longest, levels; times head down. */
  drops: number;
  fall: number;
  over: number;
  thrill: number;
  strength: number;
  sick: number;
  /** The pieces where it is too strong. */
  hot: Set<number>;
  /** Gold for each parcel that gets to the end. */
  pays: number;
}
type V3 = [number, number, number];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function rideOf(p: Plant, t: Track): Ride {
  const line = lineOf(p, t), { at, side: sides, s, k: ks, v: vs, stops } = line, times = [0];
  for (let i = 1; i < vs.length; i++) times.push(times[i - 1] + (s[i] - s[i - 1]) / Math.max(0.1, (vs[i] + vs[i - 1]) / 2));
  const end = vs.length - 1, seconds = times[end], long = s[s.length - 1];
  const ride: Ride = { line, stops, felt: [], top: 0, mean: seconds ? s[end] / seconds : 0, seconds, long, down: 1, up: 1, side: 0, air: 0, drops: 0, fall: 0, over: 0, thrill: 0, strength: 0, sick: 0, hot: new Set(), pays: 0 };
  const last = at.length - 1;
  let a = 0, b = 0, swings = 0;
  for (let i = 0; i <= last; i++) {
    // (past where it stops, only the track is there)
    if (i > end) { ride.felt.push({ k: ks[i], at: s[i], z: at[i][2] / LEVEL_Z, v: 0, down: 1, side: 0 }); continue; }
    while (s[i] - s[a] > WINDOW) a++;
    while (b < last && s[b] - s[i] < WINDOW) b++;
    const q = t.path[ks[i]];
    let down = 1, side = 0;
    if (q.make === "jump") down = 0;
    // (an elevator is no ride: its corners throw nothing)
    else if (a < i && b > i && [ks[a], ks[i], ks[b]].every((k) => t.path[k].make !== "elevator")) {
      const t1 = unit(less(at[i], at[a])), t2 = unit(less(at[b], at[i])), turn = less(t2, t1), span = (s[b] - s[a]) / 2;
      const way = unit([t1[0] + t2[0], t1[1] + t2[1], t1[2] + t2[2]]), up = unit(cross(way, sides[i])), k = vs[i] ** 2 / span / G;
      const felt: V3 = [turn[0] * k, turn[1] * k, turn[2] * k + 1];
      down = dot(felt, up), side = dot(felt, sides[i]);
    }
    const push = Math.abs(side), dt = i < end ? times[i + 1] - times[i] : 0;
    if (down < 0.25) ride.air += dt;
    swings += push * dt;
    ride.top = Math.max(ride.top, vs[i]), ride.down = Math.max(ride.down, down), ride.up = Math.min(ride.up, down), ride.side = Math.max(ride.side, push);
    if (push > SIDE || down > DOWN || down < UPWARD) ride.hot.add(ks[i]);
    ride.felt.push({ k: ks[i], at: s[i], z: at[i][2] / LEVEL_Z, v: vs[i], down, side });
  }
  // the falls: each part that only goes down, out of the figures that turn over
  const turns = (k: number) => turnsOver(t.path[k].make);
  let fell = 0;
  const landed = () => { if (fell > 1.9) ride.drops++; ride.fall = Math.max(ride.fall, Math.round(fell)), fell = 0; };
  for (let i = 1; i <= end; i++) {
    const drop = (at[i - 1][2] - at[i][2]) / LEVEL_Z, { make } = t.path[ks[i - 1]];
    if (drop > 0.01 && make !== "jump" && !turns(ks[i - 1])) fell += drop; else landed();
  }
  landed();
  ride.over = t.path.filter((_, k) => turns(k) && (!stops || k < stops.k)).length;
  const kinds = new Set(t.path.map((q) => q.make).filter((m) => m !== "belt" && m !== "lift" && m !== "brake" && !isStation(m))).size, most = Math.min;
  const thrill = (ride.top - BASE) * 0.38 + ride.fall * 0.2 + most(5, ride.drops) * 0.3 + most(4, ride.over) * 0.45 + most(3, ride.air) * 0.5 + most(2.5, ride.side) * 0.35 + kinds * 0.3;
  ride.strength = Math.max(0, (ride.down - 1) * 0.9 + ride.side * 1.1 + Math.max(0, -ride.up) * 1.2 + most(4, ride.over) * 0.3 + (ride.top - BASE) * 0.15);
  ride.sick = most(10, swings * 0.5 + ride.over * 0.7 + ride.air * 0.5);
  ride.thrill = most(10, thrill) / (ride.hot.size || ride.strength > STRONG ? 2 : 1);
  if (stops) ride.hot.add(stops.k), ride.thrill = 0;
  ride.pays = Math.round(ride.thrill * 3);
  return ride;
}
const known = new WeakMap<Track, { key: number; ride: Ride }>();
/** The same, kept while the track does not change. */
export function rated(p: Plant, t: Track): Ride {
  let key = t.to ? "port" in t.to ? 7 + t.to.port : 1e6 + t.to.track * 991 + t.to.piece : 1;
  for (const q of t.path) key = Math.imul(key, 31) + q.cell | 0, key = Math.imul(key, 31) + q.h * 64 + q.make.charCodeAt(0) * 7 + q.make.charCodeAt(1) * 3 + q.make.length | 0, key = Math.imul(key, 31) + (q.arc ?? 0) * 16 + (q.face ?? 5) * 2 + (q.free ? 1 : 0) + (q.up ?? 0) * 512 | 0;
  const had = known.get(t);
  if (had?.key === key) return had.ride;
  const ride = rideOf(p, t);
  return known.set(t, { key, ride }), ride;
}
