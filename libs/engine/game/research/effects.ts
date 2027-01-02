/**
 * What the researches and the buildings around give to the village: the load and the speed of the people, the beds of a
 * home, the pace of the posts and of the workshops.
 */
import { growGives } from "../growing/lookup.ts";
import { levelBeds } from "../sites/levels.ts";
import { quarterOf } from "../quarters/quarters.ts";
import { overUnlocks } from "./overUnlocks.ts";
import { chosen } from "../goals/choices.ts";
import { comfortOf, partBonus } from "../quarters/bonus.ts";
import { weatherFactor } from "../day/weather.ts";
import { centerOf } from "../roads/graph.ts";
import { builtOf, placedOf } from "../kinds.ts";
import { buildOf, unlockOf } from "../rules/lookup.ts";
import { vigourOf } from "../day/rules.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

/** What every research known adds to `key`, all together. */
const sumOf = (s: GameState, rules: Rules, key: "walk" | "posts" | "houses"): number =>
  overUnlocks(s, rules, key, () => s.unlocks.reduce((n, id) => n + (unlockOf(rules, id)?.effects[key] ?? 0), 0));

/** The share of load that the equipment of its storage adds to the carriers of this relay (carrierGear.ts). */
function gearOf(s: GameState, rules: Rules, relay: Placed): number {
  const list = rules.settings.carriers, level = list && relay.part ? placedOf(s, relay.part.of)?.equip : undefined;
  return level ? list!.slice(0, level).reduce((n, g) => n + g.load, 0) : 0;
}

/**
 * Pieces a carrier takes in one trip: the starting load or the best research, then the choice and the quarter of `from`
 * (its post or relay), then the equipment of the carriers of its storage.
 */
export const carryOf = (s: GameState, rules: Rules, from?: Placed, extra = 0): number => {
  const load = baseCarry(s, rules), all = rules.settings.quarters ? chosen(s, rules, "carry") + (from ? partBonus(s, rules, from, "carry") : 0) + extra : 0;
  const more = rules.settings.haul ? Math.min(all, rules.settings.haul.bonusMost) : all;
  const gear = from ? gearOf(s, rules, from) : 0;
  return capLoad(rules, more || gear ? Math.round(load * (1 + more) * (1 + gear)) : load);
};

/** No load of a walker is over `settings.haul.most`. */
export const capLoad = (rules: Rules, n: number): number => rules.settings.haul ? Math.min(n, rules.settings.haul.most) : n;

/**
 * The load of a walker, cap included: `carryOf`, less when hungry or tired, more when rested and fed, at least one
 * piece; `times`: what a stable beside him adds.
 */
export const takesOf = (s: GameState, rules: Rules, z: Citizen, from?: Placed, times = 1): number =>
  capLoad(rules, Math.floor(Math.max(1, Math.round(carryOf(s, rules, from) * vigourOf(rules, z))) * times));

const baseCarry = (s: GameState, rules: Rules): number => overUnlocks(s, rules, "carry", () => {
  let n = rules.settings.carry;
  for (const id of s.unlocks) {
    const c = unlockOf(rules, id)?.effects.carry;
    if (c !== undefined && c > n) n = c;
  }
  return n;
});

/** Tiles per second a citizen walks: the base speed, plus every research that makes walking faster. */
export const speedOf = (s: GameState, rules: Rules): number => rules.settings.citizenSpeed * (1 + sumOf(s, rules, "walk")) * weatherFactor(s, rules, "walk");

/** How much faster the posts work: 1 at the start, 1.5 with the iron tools. */
export function postsFactor(s: GameState, rules: Rules, post?: Placed): number {
  const more = (post ? auraOf(s, rules, post) : 0) + sumOf(s, rules, "posts"); // the monuments near the post
  return 1 + more;
}

/** Citizens that every home holds more than its `houses` (the research of the tarred roofs). */
export const housesBonus = (s: GameState, rules: Rules): number => sumOf(s, rules, "houses");

/**
 * Beds of a home that stands: its `houses`, the research, and one more near a market, but no more than the player left
 * open (`conf.beds`; `all`: those too). 0 for another building.
 */
export function bedsOf(s: GameState, rules: Rules, p: Placed, all = false): number {
  const houses = buildOf(rules, p.build)?.houses ?? 0;
  if (!all && p.conf?.beds !== undefined) return Math.min(p.conf.beds, bedsOf(s, rules, p, true));
  return houses && p.built ? houses + growGives(rules, p).beds + housesBonus(s, rules) + levelBeds(buildOf(rules, p.build), p) + (quarterOf(s, rules, p) === "market" ? 1 : 0) : 0;
}

/** The research that makes a fed village work faster: { item eaten, bonus }, or null. */
export const fedEffect = (s: GameState, rules: Rules): { item: string; bonus: number; slow?: number } | null => overUnlocks(s, rules, "fed", () => {
  let best: { item: string; bonus: number; slow?: number } | null = null;
  for (const id of s.unlocks) {
    const f = unlockOf(rules, id)?.effects.fed;
    if (f && (!best || f.bonus > best.bonus)) best = f;
  }
  return best;
});

/** 1, or 1 + the bonus while the village is fed. It speeds up the posts and the workshops. */
export function fedFactor(s: GameState, rules: Rules): number {
  const f = fedEffect(s, rules);
  if (!f) return 1;
  if ((s.fedUntil ?? 0) > s.time) return 1 + f.bonus;
  return 1 - (f.slow ?? 0); // a hungry village slows down (never worse than that, nobody dies)
}

/** How many tiles of water one path may cross: the setting, or more with a bridge research. */
export function bridgeLimit(s: GameState, rules: Rules): number {
  let n = rules.settings.bridgeMax;
  for (const id of s.unlocks) n = Math.max(n, unlockOf(rules, id)?.effects.bridgeMax ?? 0);
  return n;
}

/** The speed bonus of the workshop `p`: the best built `boost` building (a water wheel) near enough, or a part of the same growing building. */
export function boostOf(s: GameState, rules: Rules, p: Placed): number {
  let best = 0;
  const here = centerOf(p);
  for (const q of builtOf(s, rules, "boost")) {
    if (q === p || hasBonus(s, rules, q)) continue;
    const b = buildOf(rules, q.build)?.boost;
    if (!b || (b.only && !b.only.includes(p.build))) continue;
    const there = centerOf(q);
    if ((p.part && q.part?.of === p.part.of) || Math.hypot(here.x - there.x, here.y - there.y) <= b.radius) best = Math.max(best, b.bonus);
  }
  return best;
}

/** A block of a quarter whose `bonus` counts now: its older `boost` does not count too. */
function hasBonus(s: GameState, rules: Rules, q: Placed): boolean {
  if (!q.part || !comfortOf(s, rules)) return false;
  const of = placedOf(s, q.part.of);
  return !!of && !!buildOf(rules, of.build)?.grows?.kinds.find((k) => k.id === q.part!.kind)?.bonus;
}

/** What the monuments built within their radius add to the pace of this building (0.15 = 15 % faster); the monuments add up. */
export function auraOf(s: GameState, rules: Rules, p: Placed): number {
  let sum = 0;
  const here = centerOf(p);
  for (const q of builtOf(s, rules, "aura")) {
    if (q === p) continue;
    const a = buildOf(rules, q.build)?.aura;
    if (!a) continue;
    const there = centerOf(q);
    if (Math.hypot(here.x - there.x, here.y - there.y) <= a.radius) sum += a.bonus;
  }
  return sum;
}
