/**
 * The small memory of each inhabitant (`Citizen.past`), saved with the game: where it was, its trips, how its day
 * splits, its last three actions, the last three people it met, its mood. Information only: it changes no rule.
 *
 * Cheap: a step only compares a letter; the memory is written when something ends (a walk, a job, an event).
 * `past` is replaced, never changed in place (clone.ts copies a citizen one level deep). Robots have none; those
 * computed at a distance (far.ts) are not counted.
 */
import { clockOf } from "../day/clock.ts";
import type { Ctx } from "../ctx.ts";
import { isNum, isObject } from "../../core/json.ts";
import { lacksOf } from "../quarters/bonus.ts";
import type { Citizen, CitizenPhase, GameState, Rules } from "../types.ts";

/** d delivered, p picked up, w worked, e ate, s slept, b brought to a site, q waited. */
export type ActionCode = "d" | "p" | "w" | "e" | "s" | "b" | "q";
/** What was done, the item or the building (0: none), and the game time. */
export type Deed = [ActionCode, string | number, number];
/** Seconds walking, working, waiting, resting. */
export type Split = [number, number, number, number];

export interface Past {
  /** The building it stands at (or last reached), then the one before. */
  b: number[];
  /** What goes on: a capital letter for a walk (one per phase, `WALKS`), o working, q waiting, r resting, "" not counted. */
  k: string;
  /** Game time `k` started. */
  t: number;
  /** Seconds of the last trip, and the running mean of the trips. */
  l: number;
  m: number;
  /** The game day of `s`, the tiles walked that day. */
  n: number;
  d: number;
  /** Today, and yesterday. */
  s: Split;
  y: Split;
  /** The last three actions, the latest first. */
  a: Deed[];
  /** The last three different people met: who, and in which building; the latest first. */
  f: [number, number][];
  /** Mood, 0 to 100. */
  h: number;
}

const WALKS: Partial<Record<CitizenPhase, string>> = {
  arriving: "A", home: "H", toPost: "P", toDepot: "D", toSource: "S", toWork: "W", toStore: "T", toSite: "I",
  fetch: "F", haul: "L", toFood: "M", toSeat: "C", toBed: "B",
};
/** Under this many seconds, a wait or a piece of work is not an action worth keeping. */
const LONG_WAIT = 20, LONG_WORK = 10;
/** Weight of the last trip in the mean, and seconds for the mood to follow most of a change. */
const TRIP_WEIGHT = 0.2, MOOD_SECONDS = 300;

function kindOf(z: Citizen): string {
  const walk = WALKS[z.phase];
  if (walk) return walk;
  switch (z.phase) {
    case "wait":
    case "idle":
      return "q";
    case "take":
    case "seat":
    case "sleep":
      return "r";
    default: // gather, toPlant, cut, fromPlant, drop, work, build, handle
      return z.why ? "q" : "o";
  }
}

const walking = (k: string) => k >= "A" && k <= "Z";
const slot = (k: string) => walking(k) ? 0 : k === "o" ? 1 : k === "q" ? 2 : 3;

/** The building a walk of kind `k` led to. */
function reached(z: Citizen, k: string): number | null | undefined {
  switch (k) {
    case "S":
    case "W":
    case "T":
    case "I":
    case "L":
      return z.at;
    case "F":
      return z.trip?.source;
    case "P":
      return z.job;
    case "D":
      return z.depot;
    case "M":
      return z.day?.at;
    case "C":
      return z.day?.seat?.id;
    default:
      return z.home;
  }
}

/** Who stands in each building, made once in a step that sees somebody come in. */
const PRESENT = new WeakMap<Ctx, { t: number; in: Map<number, Citizen[]> }>();

/** The building one is in (not while walking). */
function insideOf(z: Citizen): number | null {
  const p = z.past;
  if (p?.b.length) return p.k === "" || walking(p.k) ? null : p.b[0];
  return z.phase === "work" ? z.job : null; // (a save without memory: those at work are known)
}

function present(c: Ctx): Map<number, Citizen[]> {
  let p = PRESENT.get(c);
  if (p?.t === c.s.time) return p.in;
  p = { t: c.s.time, in: new Map() };
  for (const z of c.s.citizens) {
    const at = insideOf(z);
    if (at == null) continue;
    const list = p.in.get(at);
    if (list) list.push(z);
    else p.in.set(at, [z]);
  }
  PRESENT.set(c, p);
  return p.in;
}

const met = (list: [number, number][], id: number, at: number): [number, number][] => [[id, at] as [number, number], ...list.filter((x) => x[0] !== id)].slice(0, 3);

/** `z` came into `at`: it and up to three people there remember each other. */
function meet(c: Ctx, z: Citizen, past: Past, at: number) {
  const all = present(c);
  let list = all.get(at);
  if (!list) all.set(at, list = []);
  let n = 0;
  for (let i = list.length - 1; i >= 0 && n < 3; i--) {
    const q = list[i];
    // (the list was made at the start of the arrivals of this step: who left since is passed over)
    if (q.id === z.id || q.far || insideOf(q) !== at) continue;
    past.f = met(past.f, q.id, at);
    if (q.past) q.past = { ...q.past, f: met(q.past.f, z.id, at) };
    n++;
  }
  if (!list.includes(z)) list.push(z);
}

/** How it feels now, from 0 to 100: food, rest, comfort, what its quarters lack, long trips and long waits. */
function feeling(s: GameState, rules: Rules, z: Citizen, p: Past, day: number): number {
  const t = z.day;
  let n = 70;
  if (t?.hungry) n -= 30;
  else if (t?.ate === day) n += 10;
  n += ((t?.rest ?? 1) - 0.5) * 20;
  if (t?.cosy) n += 10;
  if (z.homeless !== undefined) n -= 20;
  let lack = 0;
  for (const l of lacksOf(s, rules, z)) lack += l.much;
  n -= Math.min(25, lack * 8);
  n -= Math.min(15, Math.max(0, p.m - 30) / 4);
  const all = sum(p.s) + sum(p.y);
  if (all > 0) n -= Math.min(15, Math.max(0, (p.s[2] + p.y[2]) / all - 0.15) * 30);
  return Math.max(0, Math.min(100, n));
}

const sum = (s: Split) => s[0] + s[1] + s[2] + s[3];

/**
 * After the step of one citizen. `was`: its phase before it; `held`: the pieces it had then; `from`: the length of
 * the list of events then (those added since are its own).
 */
export function remember(c: Ctx, z: Citizen, was: CitizenPhase, held: number, from: number) {
  if (z.robot) return;
  const p = z.past;
  if (z.far) {
    if (p?.k) z.past = { ...p, k: "" };
    return;
  }
  const k = kindOf(z);
  if (p && p.k === k && c.events.length === from && (held > 0 || was !== "handle" || !z.carry?.n)) return;
  write(c, z, k, was, held, from);
}

function write(c: Ctx, z: Citizen, k: string, was: CitizenPhase, held: number, from: number) {
  const s = c.s, now = Math.round(s.time), day = clockOf(s.time, c.rules.settings, s.clockStart).day, old = z.past;
  const p: Past = old ? { ...old } : { b: [], k, t: now, l: 0, m: 0, n: day, d: 0, s: [0, 0, 0, 0], y: [0, 0, 0, 0], a: [], f: [], h: -1 };
  const did = (code: ActionCode, ref: string | number | null | undefined) => p.a = [[code, ref ?? 0, now] as Deed, ...p.a].slice(0, 3);

  if (p.n !== day) {
    p.y = p.n === day - 1 ? p.s : [0, 0, 0, 0];
    p.s = [0, 0, 0, 0];
    p.n = day;
    p.d = 0;
  }
  // what ends now; a walk that only changes its aim goes on (but not from the reserve to the site: two trips)
  let came: number | null = null, dt = 0;
  if (old && old.k !== k && !(walking(old.k) && walking(k) && old.k !== "F" && old.k !== "L")) {
    dt = Math.max(0, now - old.t);
    if (old.k) {
      p.s = [...p.s];
      p.s[slot(old.k)] += dt;
    }
    if (walking(old.k)) {
      p.l = dt;
      p.m = p.m ? Math.round(p.m + (dt - p.m) * TRIP_WEIGHT) : dt;
      if (!walking(k)) {
        let tiles = 0;
        for (let i = 1; i < Math.min(z.leg, z.route.length); i++) tiles += Math.hypot(z.route[i].x - z.route[i - 1].x, z.route[i].y - z.route[i - 1].y);
        p.d += Math.round(tiles);
      }
      came = reached(z, old.k) ?? null;
    } else if (old.k === "o" && dt >= LONG_WORK && z.job !== null) did("w", z.job);
    else if (old.k === "q" && dt >= LONG_WAIT) did("q", p.b[0]);
    p.t = now;
  } else if (old && !old.k) p.t = now;
  p.k = k;

  for (let i = from; i < c.events.length; i++) {
    const e = c.events[i];
    if (e.type === "ate") did("e", e.item);
    else if ((e.type === "stored" || e.type === "delivered" || e.type === "fed") && e.id === z.id) did("d", e.item);
    else if (e.type === "hauled" && e.id === z.id) did(z.phase === "haul" ? "p" : "b", e.item);
  }
  if (was === "handle" && !held && z.carry?.n) did("p", z.carry.id);
  if (was === "sleep" && z.phase !== "sleep") did("s", z.day?.at);

  if (came !== null) {
    if (p.b[0] !== came) p.b = p.b.length ? [came, p.b[0]] : [came];
    z.past = p;
    meet(c, z, p, came);
  }
  if (p.h < 0 || dt > 0) {
    const is = feeling(s, c.rules, z, p, day);
    p.h = p.h < 0 ? Math.round(is) : Math.round((p.h + (is - p.h) * Math.min(1, dt / MOOD_SECONDS)) * 10) / 10;
  }
  z.past = p;
}

// ---------- reading ----------

/** 0..100, null: nothing known yet. */
export const moodOf = (z: Citizen): number | null => z.past ? Math.round(z.past.h) : null;

/** Seconds of the running mean of its trips, null: none yet. */
export const meanTrip = (z: Citizen): number | null => z.past?.m ? z.past.m : null;

/** The shares of walking, working, waiting and resting over today and yesterday (and what goes on at `time`). */
export function dayShare(z: Citizen, time?: number): Split | null {
  const p = z.past;
  if (!p) return null;
  const all = p.s.map((n, i) => n + p.y[i]) as Split;
  if (p.k && time !== undefined) all[slot(p.k)] += Math.max(0, time - p.t);
  const n = sum(all);
  return n ? all.map((x) => x / n) as Split : null;
}

export interface TownMemory {
  /** How many have a memory. */
  people: number;
  /** 0..100, seconds, and shares of the time; null: nothing known yet. */
  mood: number | null;
  trip: number | null;
  share: Split | null;
}

export function townMemory(s: GameState): TownMemory {
  let people = 0, mood = 0, trip = 0, trips = 0, timed = 0;
  const share: Split = [0, 0, 0, 0];
  for (const z of s.citizens) {
    if (!z.past || z.robot) continue;
    people++;
    mood += z.past.h;
    const m = meanTrip(z), d = dayShare(z, s.time);
    if (m !== null) trip += m, trips++;
    if (d) {
      timed++;
      for (let i = 0; i < 4; i++) share[i] += d[i];
    }
  }
  return {
    people,
    mood: people ? Math.round(mood / people) : null,
    trip: trips ? Math.round(trip / trips) : null,
    share: timed ? share.map((x) => x / timed) as Split : null,
  };
}

// ---------- the save ----------

const CODES = ["d", "p", "w", "e", "s", "b", "q"];
const num = (v: unknown) => isNum(v) && v >= 0 ? v : 0;
const split = (v: unknown): Split => [0, 1, 2, 3].map((i) => Math.round(num(Array.isArray(v) ? v[i] : 0))) as Split;

/** The memory of a save, repaired: buildings that are gone are dropped; undefined: none. */
export function savedMemory(v: unknown, placedIds: Set<number>): Past | undefined {
  if (!isObject(v)) return undefined;
  const there = (id: unknown): id is number => isNum(id) && placedIds.has(id);
  const k = typeof v.k === "string" && /^([oqr]|[A-Z])?$/.test(v.k) ? v.k : "";
  return {
    b: (Array.isArray(v.b) ? v.b : []).filter(there).slice(0, 2),
    k,
    t: num(v.t),
    l: num(v.l),
    m: num(v.m),
    n: isNum(v.n) ? v.n : 0,
    d: num(v.d),
    s: split(v.s),
    y: split(v.y),
    a: (Array.isArray(v.a) ? v.a : []).flatMap((x): Deed[] => {
      if (!Array.isArray(x) || !CODES.includes(x[0]) || (typeof x[1] !== "string" && !isNum(x[1]))) return [];
      return [[x[0] as ActionCode, isNum(x[1]) && !placedIds.has(x[1]) ? 0 : x[1], num(x[2])]];
    }).slice(0, 3),
    f: (Array.isArray(v.f) ? v.f : []).flatMap((x): [number, number][] => Array.isArray(x) && isNum(x[0]) && there(x[1]) ? [[x[0], x[1]]] : []).slice(0, 3),
    h: Math.min(100, num(v.h)),
  };
}
