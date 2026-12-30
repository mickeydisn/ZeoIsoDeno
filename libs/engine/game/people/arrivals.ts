/**
 * The newcomers. Somebody comes while a fire stands (a build of the role "fire", or one the rules mark `fire`: a
 * hearth, a kitchen, the square of the totem) and a bed is free. `growthOf` says to the player why the village grows
 * or not: it reads what `stepArrivals` reads, nothing else.
 */
import { chosen } from "../goals/choices.ts";
import { rankOf } from "../towns/city.ts";
import type { Ctx } from "../ctx.ts";
import { random } from "../ctx.ts";
import { difficultyOf } from "../day/difficulty.ts";
import { centerOf } from "../roads/graph.ts";
import { homesNow, type Homes } from "./homes.ts";
import { placesOpen } from "./jobs.ts";
import { quarterOf, WATER_ARRIVAL } from "../quarters/quarters.ts";
import { pickName } from "../towns/townNames.ts";
import { buildOf } from "../rules/lookup.ts";
import type { BuildDef, Citizen, GameState, Placed, Rules } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { placedOf } from "../kinds.ts";
import { spanBetween } from "../roads/links.ts";

/** Do people gather round it? */
export const isFire = (def: BuildDef | undefined): boolean => !!def && (def.role === "fire" || def.fire === true);
/** The fires that burn. */
export const firesOf = (s: GameState, rules: Rules): Placed[] => s.placed.filter((p) => p.built && isFire(buildOf(rules, p.build)));
/** Is there one? (asked at each step: it stops at the first) */
const hasFire = (s: GameState, rules: Rules): boolean => s.placed.some((p) => p.built && isFire(buildOf(rules, p.build)));

/** Seconds between two newcomers: the appeal of the built decorations (not kept in the state) shortens it. */
export function arrivalDelay(s: GameState, rules: Rules): number {
  const set = rules.settings;
  if (!s.citizens.length) return set.arrivalFirst;
  const appeal = s.placed.reduce((n, p) => n + (p.built ? (buildOf(rules, p.build)?.appeal ?? 0) * (p.part?.n ?? 1) : 0), 0);
  const shore = s.placed.some((p) => p.built && buildOf(rules, p.build)?.houses && quarterOf(s, rules, p) === "water");
  return set.arrivalEvery * (shore ? 1 - WATER_ARRIVAL : 1) * (1 - rankOf(s).arrival) * (1 - Math.min(set.appealCap, appeal / 100)) / (1 + chosen(s, rules, "arrivals"));
}

/** Why nobody comes. */
export type GrowthBlock =
  | { code: "no_fire" }
  /** The fire is not finished. */
  | { code: "fire_building"; id: number }
  | { code: "no_home" }
  /** A home is being built: its beds come with it. */
  | { code: "home_building"; id: number; beds: number }
  /** The player closed beds, and no other is free. `id`: a home that has some. */
  | { code: "beds_closed"; id: number; n: number }
  | { code: "beds_full"; beds: number; people: number }
  /** People of the village wait for a bed: they come first. */
  | { code: "moving"; n: number }
  /** On a hard game, people leave because something is missing. */
  | { code: "leaving" };

export interface Growth {
  people: number;
  beds: number;
  freeBeds: number;
  homeless: number;
  /** Seconds until the next newcomer; null: nobody comes, `blocks` says why (what to do first comes first). */
  next: number | null;
  blocks: GrowthBlock[];
}

/** Why the village grows or not. Pure. */
export function growthOf(s: GameState, rules: Rules, homes: Homes = homesNow(s, rules)): Growth {
  const blocks: GrowthBlock[] = [], waiting = homes.homeless.length + homes.over;
  const site = (test: (d: BuildDef) => boolean) => s.placed.find((p) => { const d = buildOf(rules, p.build); return !p.built && !!d && test(d); });
  if (!hasFire(s, rules)) {
    const p = site(isFire);
    blocks.push(p ? { code: "fire_building", id: p.id } : { code: "no_fire" });
  }
  if (homes.freeBeds <= 0) {
    const p = site((d) => !!d.houses), shut = homes.closed ? s.placed.find((q) => q.conf?.beds !== undefined && bedsOf(s, rules, q, true) > bedsOf(s, rules, q)) : undefined;
    blocks.push(
      p ? { code: "home_building", id: p.id, beds: buildOf(rules, p.build)!.houses! }
        : shut ? { code: "beds_closed", id: shut.id, n: homes.closed }
        : homes.beds ? { code: "beds_full", beds: homes.beds, people: s.citizens.length } : { code: "no_home" },
    );
  } else if (waiting > 0) blocks.push({ code: "moving", n: waiting });
  const needs = s.needs && s.age >= (rules.settings.needsFrom ?? Infinity) ? Math.min(s.needs.food, s.needs.sleep, s.needs.warmth) : 1;
  const leaving = difficultyOf(s, rules).leave && s.needs?.leaveAt !== undefined && needs < 0.25;
  const next = blocks.length ? null : Math.max(0, s.arrivalAt === null ? arrivalDelay(s, rules) : s.arrivalAt - s.time);
  if (leaving) blocks.push({ code: "leaving" });
  return { people: s.citizens.length, beds: homes.beds, freeBeds: homes.freeBeds, homeless: homes.homeless.length, next, blocks };
}

/**
 * A home with a free bed. Preferably one that a path links to a building that lacks people (first one with nobody at
 * all), so the newcomer can work there; else the first free one.
 */
function freeHome(c: Ctx, homes: Homes): Placed | null {
  const free = [...homes.free.keys()].map((id) => placedOf(c.s, id)!);
  if (free.length < 2) return free[0] ?? null;
  for (const p of placesOpen(c)) {
    const home = free.find((h) => spanBetween(c, h.id, p.id) !== null);
    if (home) return home;
  }
  return free[0];
}

/** The families of a finished stage come all at once into the free beds; the others wait for a bed to open. */
function stepFamilies(c: Ctx): void {
  while (c.s.families) {
    const homes = homesNow(c.s, c.rules);
    if (homes.freeBeds <= 0 || homes.homeless.length + homes.over > 0) return;
    const home = freeHome(c, homes);
    if (!home) return;
    arrive(c, home);
    if (!--c.s.families) delete c.s.families;
  }
}

export function stepArrivals(c: Ctx) {
  stepFamilies(c);
  const s = c.s, fire = hasFire(s, c.rules), homes = homesNow(s, c.rules);
  // a village that has beds and no fire: the page warns after a while
  if (!fire && homes.freeBeds > 0 && s.citizens.length) s.noFire ??= s.time;
  else delete s.noFire;
  // those of the village who need a bed come first
  if (!fire || homes.freeBeds <= 0 || homes.homeless.length + homes.over > 0) {
    s.arrivalAt = null;
    return;
  }
  const set = c.rules.settings;
  if (s.arrivalAt === null) s.arrivalAt = s.time + arrivalDelay(s, c.rules);
  if (s.time < s.arrivalAt) return;
  const home = freeHome(c, homes);
  s.arrivalAt = null;
  if (home) arrive(c, home);
}

/** A newcomer walks in toward `home`. */
function arrive(c: Ctx, home: Placed): void {
  const s = c.s, set = c.rules.settings;
  const h = centerOf(home);
  const dx = s.world.arrival.x - h.x, dy = s.world.arrival.y - h.y;
  const len = Math.hypot(dx, dy);
  const d = Math.min(len, set.arrivalDistance);
  const ux = len > 1e-6 ? dx / len : -1, uy = len > 1e-6 ? dy / len : 0;
  const start = { x: h.x + ux * d, y: h.y + uy * d };
  const cit: Citizen = {
    id: s.nextId++,
    name: pickName(set.names, s.citizens.map((z) => z.name), random(s)),
    home: home.id,
    job: null,
    depot: null,
    phase: "arriving",
    x: start.x,
    y: start.y,
    carry: null,
    route: [h],
    leg: 0,
    timer: 0,
    why: null,
  };
  s.citizens.push(cit);
  c.events.push({ type: "citizenArrived", id: cit.id, x: cit.x, y: cit.y });
}
