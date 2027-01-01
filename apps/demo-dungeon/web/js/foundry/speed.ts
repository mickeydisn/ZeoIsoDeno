/**
 * The speed of a wagon of « La Fonderie » all along a track, by its energy: what a fall gives, a climb takes back, the rails
 * wear. Only the level (slowly), the chain, the launcher, the trampoline and the machines push. Pure.
 */
import { chained, ends, sample, STRIDE, TAKEOFF } from "./shape.ts";
import { isStation } from "./track.ts";
import { fallOf, type Make, type Piece, type Plant, spanOf, type Track } from "./types.ts";

/**
 * Tiles a second. BASE: the level pushes until it goes so fast; UP: the chain; FLIGHT: a trampoline throws at least so fast;
 * HELD: what a brake leaves; TOP: never faster.
 */
export const BASE = 1.6, UP = 1.3, FLIGHT = 3, HELD = 2, TOP = 12;
/** The weight; what the rails take, and the air by the square of the speed; a brake; a launcher, and what it cannot go beyond. */
export const G = 12;
const RUB = 0.15, AIR = 0.006, BRAKE = 34, PUSH = 16, LAUNCHED = 9.8;
/** What a level, and a speed of one, are called for the player: with a level of 3 m, the falls give their true speeds. */
export const METRES = 3, KMH = 10;
/** Faster than this, a parcel bursts: going into an elevator, and into a machine or a door. */
export const SAFE = { elevator: 3.5, arrive: 6 } as const;
/** The speed a figure must be come into with (its height, and what the rails take on the way up). */
export const NEED: Partial<Record<Make, number>> = { loop: 7.6, bigloop: 9.1, twist: 5.3, hill: 4.6 };

/** The levels a rider goes down on piece `k` (less than 0: up). */
export function dropOf(p: Plant, t: Track, k: number): number {
  const [a, , b] = ends(p, t, k);
  return (a[2] - b[2]) / 0.32;
}
/** A track as points close to each other: six at least on each tile. Of each: the place along, the height, the side and the roll, the piece; then the speed. */
export interface Line {
  /** Where each piece begins in it; one more for the end. */
  first: number[];
  at: [number, number, number][];
  side: [number, number, number][];
  s: number[];
  k: number[];
  /** The speed there; nothing from where it stops on. */
  v: number[];
  /** Where a wagon stops, if it does not get to the end: the point, its piece; the speed it had at the foot, the one it needed. */
  stops?: { i: number; k: number; had: number; need: number };
}
/** What pushes on a piece, one way or another: a wagon never stops there. */
function pushed(t: Track, k: number, climbs: boolean): boolean {
  const q: Piece = t.path[k];
  if (isStation(q.make) || q.make === "brake" || q.make === "launch" || q.make === "jump" || q.make === "elevator" || fallOf(q.make) > 0) return true;
  return q.make === "belt" || q.make === "lift" ? !climbs || chained(t, k) : false;
}
export function lineOf(p: Plant, t: Track): Line {
  const line: Line = { first: [], at: [], side: [], s: [], k: [], v: [] }, { at, side, s, k: ks, v: vs } = line;
  let long = 0;
  const put = (one: Float32Array, j: number, f: number, k: number) => {
    const a = (d: number) => f ? one[j + d] + (one[j + STRIDE + d] - one[j + d]) * f : one[j + d], roll = a(5), here: [number, number, number] = [a(0), a(1), a(2)], was = at[at.length - 1];
    // (in the air, only the way over the ground counts)
    if (was) long += Math.max(1e-4, Math.hypot(here[0] - was[0], here[1] - was[1], t.path[k].make === "jump" ? 0 : here[2] - was[2]));
    at.push(here), side.push([a(3) * Math.cos(roll), a(4) * Math.cos(roll), Math.sin(roll)]), s.push(long), ks.push(k);
  };
  const climbs: boolean[] = [];
  t.path.forEach((q, k) => {
    const one = sample(p, t, k), n = one.length / STRIDE - 1, many = Math.max(1, Math.ceil(6 * spanOf(q.make) / n));
    line.first.push(at.length), climbs.push(one[n * STRIDE + 2] > one[2] + 0.01);
    for (let i = 0; i < n * many; i++) put(one, Math.floor(i / many) * STRIDE, i % many / many, k);
    if (k === t.path.length - 1) put(one, n * STRIDE, 0, k);
  });
  const last = at.length - 1;
  line.first.push(last);
  let e = BASE * BASE, foot = 0;
  for (let i = 0; i < last; i++) {
    vs.push(Math.sqrt(e));
    const k = ks[i], { make } = t.path[k], ds = s[i + 1] - s[i], half = (i - line.first[k]) / (line.first[k + 1] - line.first[k]), free = !pushed(t, k, climbs[k]);
    if (!free) foot = i + 1;
    if (make !== "jump") e -= 2 * G * (at[i + 1][2] - at[i][2]);
    e -= 2 * (RUB + AIR * e) * ds;
    if (make === "brake") e = Math.max(Math.min(e, HELD * HELD), vs[i] ** 2 - 2 * BRAKE * ds);
    else if (make === "launch") e = Math.max(e, Math.min(LAUNCHED ** 2, e + 2 * PUSH * ds));
    else if (make === "jump") e = Math.max(e, half < TAKEOFF ? 0 : FLIGHT * FLIGHT);
    else if (isStation(make)) e = half >= 0.5 ? BASE * BASE : Math.min(e, BASE * BASE + Math.max(0, vs[line.first[k]] ** 2 - BASE * BASE) * (1 - half * 2));
    if (!free) e = Math.max(e, climbs[k] && !isStation(make) ? UP * UP : BASE * BASE);
    e = Math.min(TOP * TOP, e);
    if (e > 0.04) continue;
    // (it stops: what it lacked is the height left to the top of this climb)
    let top = i;
    for (let j = i; j <= last && !pushed(t, ks[j], climbs[ks[j]]); j++) if (at[j][2] > at[top][2]) top = j;
    const had = vs[foot];
    line.stops = { i, k, had, need: Math.sqrt(had * had + 2 * G * (at[top][2] - at[i][2]) + 2 * (RUB + AIR * had * had / 2) * (s[top] - s[i])) + 0.1 };
    return line;
  }
  vs.push(Math.sqrt(e));
  return line;
}
/** Of a place on the track (a piece and a share of it): the point of the line before it, and how far to the next. */
function spot(line: Line, at: number): [number, number] {
  const k = Math.max(0, Math.min(line.first.length - 2, Math.floor(at))), a = line.first[k], n = line.first[k + 1] - a, f = Math.max(0, Math.min(1, at - k)) * n, i = Math.min(n - 1, Math.floor(f));
  return [a + i, f - i];
}
export function speedAt(line: Line, at: number): number {
  const [i, f] = spot(line, at), a = line.v[i] ?? 0;
  return a + ((line.v[i + 1] ?? 0) - a) * f;
}
/** The place `far` tiles further along (less than 0: back). */
export function moved(line: Line, at: number, far: number): number {
  let [i, f] = spot(line, at);
  const { s, k, first } = line, last = s.length - 1, aim = s[i] + (s[i + 1] - s[i]) * f + far;
  while (i < last - 1 && s[i + 1] <= aim) i++;
  while (i > 0 && s[i] > aim) i--;
  f = Math.max(0, Math.min(1, (aim - s[i]) / (s[i + 1] - s[i] || 1)));
  return k[i] + (i - first[k[i]] + f) / (first[k[i] + 1] - first[k[i]]);
}
/** The speed of a wagon left to itself there, after `dt`: it may go back. */
export function rolled(line: Line, at: number, v: number, dt: number): number {
  const [i] = spot(line, at), slope = (line.at[i + 1][2] - line.at[i][2]) / (line.s[i + 1] - line.s[i] || 1), pulled = v - G * slope * dt, rub = (RUB * 3 + AIR * v * v) * dt;
  return Math.abs(pulled) <= rub ? 0 : pulled - Math.sign(pulled) * rub;
}
