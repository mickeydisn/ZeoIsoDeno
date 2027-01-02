/**
 * The settings of a building (Placed.conf) and the flow counters.
 *
 *   applyConf(rules, p, set)   -> the refusal (code and numbers) or null; changes `p.conf` when it is fine
 *   isOff / priorityOf / accepts / keptOf    what the citizens and the carriers read (`flow`: storeFlow.ts)
 *   bumpTraffic / recordTrip   the counters behind the flow view (tiles, relays)
 *
 * Pure and small: the reducer (state.ts) turns a refusal into the player's message, and frees the
 * citizen of a building that was switched off.
 */
import { overAge, sharedStacks, STORE_STACK, stacksTotal, stacksUsed } from "./goods/stacks.ts";
import { buildOf } from "./rules/lookup.ts";
import { tableBuilds } from "./work/tableWork.ts";
import type { BuildConf, BuildConfSet, BuildDef, Citizen, GameState, Placed, Rules } from "./types.ts";

/** The roles where a citizen works (they can be switched off and given a priority). */
const WORKING = ["post", "workshop", "relay", "school", "trade", "nursery"];

/** How many citizens can work at a building at the same time. */
export const placesOf = (def: BuildDef, p?: Placed): number => {
  // a trading post: the merchants its routes ask for, none for a village a train serves
  if (def.role === "trade") return (p?.trade ?? []).reduce((n, r) => n + (r.rail ? 0 : r.workers), 0);
  const own = def.robots ? 0 : def.places ?? (def.role === "relay" ? def.porters ?? 1 : def.role === "post" || def.role === "school" || def.role === "nursery" || def.workshop ? 1 : def.shop ? 2 : 0);
  // the carriers a relay part brings itself
  if (p?.part?.porters !== undefined) return p.part.porters;
  // a part of a growing building: one place for each unit grown (a school: the places of one school for each)
  if (!own || !p?.part) return own;
  // and what the halls lend it
  return def.role === "school" ? own * p.part.n : p.part.n + (p.part.hands ?? 0);
};

/** The people wanted when the player said nothing: one (a relay, a part of a growing building: all its own places, none of the halls'). */
export const usualOf = (def: BuildDef, p: Placed): number => def.role === "relay" || def.role === "trade" || p.part ? placesOf(def, p) - (p.part?.hands ?? 0) : Math.min(1, placesOf(def, p));

/** The citizens working at the building `p` (a carrier has its relay as its job too). */
export const crewOf = (s: GameState, p: Placed): Citizen[] => s.citizens.filter((z) => z.job === p.id && !z.stuck);

/** Every carrier of the village: the citizens and the robots. */
export const carriers = (s: GameState): Citizen[] => (s.robots ? [...s.citizens, ...s.robots] : s.citizens);

/** How many people are wanted at `p`: what the player set, else one (a relay: all its places), never more than the places. */
export function wantedOf(def: BuildDef, p: Placed): number {
  return Math.min(placesOf(def, p), p.conf?.crew ?? usualOf(def, p));
}

/** The same as the player sees it: where people help by themselves, those who are here (`here`) count too. */
export const askedOf = (rules: Rules, def: BuildDef, p: Placed, here: number): number =>
  rules.settings.lively && p.conf?.crew === undefined ? Math.min(placesOf(def, p), Math.max(wantedOf(def, p), here)) : wantedOf(def, p);

/** Each person after the first counts for 80 % of one: two at a workshop make it 1.8 times faster. */
export const crewFactor = (n: number): number => (n > 1 ? 1 + 0.8 * (n - 1) : Math.max(n, 0));

export const isOff = (p: Placed): boolean => p.conf?.off === true;

/** 0, 1 (normal) or 2. */
export const priorityOf = (p: Placed): number => p.conf?.priority ?? 1;

/** How many of `item` the carriers leave in the reserve `p`. */
export const keptOf = (p: Placed, item: string): number => p.conf?.keep?.[item] ?? 0;

export interface ConfRefusal {
  code: string;
  vars: Record<string, string | number>;
}

const notFor = (def: BuildDef): ConfRefusal => ({ code: "conf_not_for", vars: { build: def.name } });

/** Applies `set` to `p.conf`, or says why not. Nothing changes when it is refused. */
export function applyConf(rules: Rules, p: Placed, set: BuildConfSet): ConfRefusal | null {
  const def = buildOf(rules, p.build);
  if (!def || typeof set !== "object" || set === null) return { code: "unknown", vars: {} };
  const known = (id: unknown) => typeof id === "string" && rules.items.some((i) => i.id === id);
  const conf: BuildConf = { ...p.conf, ...(p.conf?.only ? { only: [...p.conf.only] } : {}), ...(p.conf?.keep ? { keep: { ...p.conf.keep } } : {}) };
  if ("off" in set && set.off !== undefined) {
    if (typeof set.off !== "boolean") return { code: "unknown", vars: {} };
    if (!WORKING.includes(def.role) && !def.shop) return notFor(def);
    if (set.off) conf.off = true;
    else delete conf.off;
  }
  if ("priority" in set && set.priority !== undefined) {
    if (set.priority !== 0 && set.priority !== 1 && set.priority !== 2) return { code: "unknown", vars: {} };
    if (!WORKING.includes(def.role) && !def.shop && def.role !== "depot") return notFor(def);
    if (set.priority === 1) delete conf.priority;
    else conf.priority = set.priority;
  }
  if ("flow" in set && set.flow !== undefined) {
    if (def.role !== "depot") return notFor(def);
    if (set.flow === null) delete conf.flow;
    else if (set.flow !== "in" && set.flow !== "out") return { code: "unknown", vars: {} };
    else conf.flow = set.flow;
  }
  if ("only" in set && set.only !== undefined) {
    // a reserve takes these items; a sorting arm takes only these
    if (def.role !== "depot" && !def.arm) return notFor(def);
    if (set.only === null) delete conf.only;
    else if (!Array.isArray(set.only) || !set.only.every(known)) return { code: "unknown", vars: {} };
    else if (set.only.length === 0) delete conf.only; // nothing listed = no choice made = it takes everything
    else conf.only = [...new Set(set.only)];
    // a reserve keeps stacks: the items listed share them
    if (def.role === "depot") {
      if (conf.only) conf.stacks = sharedStacks(stacksTotal(def, p), conf.only);
      else delete conf.stacks;
      delete conf.only;
    }
  }
  if ("stacks" in set && set.stacks !== undefined) {
    if (def.role !== "depot") return notFor(def);
    if (set.stacks !== null && (typeof set.stacks !== "object" || Array.isArray(set.stacks))) return { code: "unknown", vars: {} };
    const entries = Object.entries(set.stacks ?? {});
    if (entries.some(([id, n]) => !known(id) || !Number.isInteger(n) || n < 1)) return { code: "unknown", vars: {} };
    const sum = entries.reduce((n, [, x]) => n + x, 0), total = stacksTotal(def, p);
    // fewer is always accepted, even where the building shrank under what was chosen
    if (sum > total && sum > stacksUsed(p)) return { code: "stacks_too_many", vars: { n: total } };
    const aged = overAge(rules, p, Object.fromEntries(entries));
    if (aged) return { code: "stacks_age", vars: { n: aged.total, age: aged.age } };
    if (entries.length) conf.stacks = Object.fromEntries(entries);
    else delete conf.stacks;
  }
  // what is not among chosen stacks is refused already
  if (def.role === "depot" && conf.stacks && (set.only || set.stacks)) delete conf.refuse;
  if ("refuse" in set && set.refuse !== undefined) {
    if (def.role !== "depot") return notFor(def);
    if (set.refuse !== null && (!Array.isArray(set.refuse) || !set.refuse.every(known))) return { code: "unknown", vars: {} };
    if (set.refuse?.length) conf.refuse = [...new Set(set.refuse)];
    else delete conf.refuse;
  }
  if ("keep" in set && set.keep !== undefined) {
    if (def.role !== "depot") return notFor(def);
    if (set.keep === null) delete conf.keep;
    else {
      if (typeof set.keep !== "object" || Array.isArray(set.keep)) return { code: "unknown", vars: {} };
      const keep: Record<string, number> = {};
      for (const [id, n] of Object.entries(set.keep)) {
        if (!known(id) || typeof n !== "number" || !Number.isFinite(n) || n < 0) return { code: "unknown", vars: {} };
        if (Math.floor(n) > 0) keep[id] = Math.floor(n);
      }
      if (Object.keys(keep).length) conf.keep = keep;
      else delete conf.keep;
    }
  }
  if ("crew" in set && set.crew !== undefined) {
    if (!WORKING.includes(def.role)) return notFor(def);
    const places = placesOf(def, p), normal = usualOf(def, p);
    if (set.crew === null) delete conf.crew;
    else if (typeof set.crew !== "number" || !Number.isInteger(set.crew) || set.crew < 0) return { code: "unknown", vars: {} };
    else if (set.crew > places) return { code: "crew_too_big", vars: { build: def.name, n: places } };
    else if (set.crew === normal && (p.part || !rules.settings.lively)) delete conf.crew; // the normal value clears it (a part: all its places, those it grows later too); where people help by themselves it says "no more than that"
    else conf.crew = set.crew;
  }
  if ("beds" in set && set.beds !== undefined) {
    if (!def.houses) return notFor(def);
    if (set.beds === null) delete conf.beds;
    else if (typeof set.beds !== "number" || !Number.isInteger(set.beds) || set.beds < 0) return { code: "unknown", vars: {} };
    else conf.beds = set.beds;
  }
  let turn: string | undefined;
  if ("recipes" in set && set.recipes !== undefined) {
    // a worked table part: the recipes it takes in turn
    if (!def.tableOf) return notFor(def);
    if (!Array.isArray(set.recipes)) return { code: "unknown", vars: {} };
    if (!set.recipes.length) return { code: "recipe_none", vars: {} };
    const head = p.build.slice(0, p.build.indexOf("~") + 1);
    if (!set.recipes.every((id) => typeof id === "string" && buildOf(rules, head + id))) return { code: "unknown", vars: {} };
    conf.recipes = tableBuilds(rules, p).map((b) => b.id.slice(head.length)).filter((id) => set.recipes!.includes(id));
    if (!conf.recipes.includes(p.build.slice(head.length))) turn = head + conf.recipes[0];
  }
  if ("stopAt" in set && set.stopAt !== undefined) {
    if (!def.workshop && !def.extractor) return notFor(def);
    delete conf.stopAts; // one number for all
    // "none" or one stack, asked for: kept as the player's, unlike the start value (limits.ts)
    if (set.stopAt === null || set.stopAt === STORE_STACK) conf.hand = true;
    else delete conf.hand;
    if (set.stopAt === null) delete conf.stopAt;
    else if (typeof set.stopAt !== "number" || !Number.isFinite(set.stopAt) || set.stopAt < 1) return { code: "unknown", vars: {} };
    else conf.stopAt = Math.floor(set.stopAt);
    delete p.enough; // the stock is looked at again at the next step
    delete p.stopped;
  }
  if ("stopAts" in set && set.stopAts !== undefined) {
    if (!def.tableOf) return notFor(def);
    if (!set.stopAts || typeof set.stopAts !== "object" || Array.isArray(set.stopAts)) return { code: "unknown", vars: {} };
    const made = tableBuilds(rules, p).map((b) => b.workshop!.out[0].id), stopAts = { ...conf.stopAts };
    // the common number first becomes one of each
    if (conf.stopAt !== undefined) for (const item of made) stopAts[item] ??= conf.stopAt;
    delete conf.stopAt;
    for (const [item, n] of Object.entries(set.stopAts)) {
      if (!known(item) || (n !== null && (typeof n !== "number" || !Number.isFinite(n) || n < 1))) return { code: "unknown", vars: {} };
      if (n === null) delete stopAts[item];
      else if (made.includes(item)) stopAts[item] = Math.floor(n);
    }
    if (Object.keys(stopAts).length) conf.stopAts = stopAts;
    else delete conf.stopAts;
    delete p.enough;
    delete p.stopped;
  }
  if (turn) p.build = turn;
  if (Object.keys(conf).length) p.conf = conf;
  else delete p.conf;
  return null;
}

/** The conf as a save may hold it: what is sound is kept, the rest is dropped. */
export function cleanConf(raw: unknown, itemIds: (id: string) => boolean = () => true): BuildConf | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const conf: BuildConf = {};
  if (r.off === true) conf.off = true;
  if (r.priority === 0 || r.priority === 2) conf.priority = r.priority;
  if (r.flow === "in" || r.flow === "out") conf.flow = r.flow;
  if (Array.isArray(r.only)) {
    const only = r.only.filter((x): x is string => typeof x === "string" && itemIds(x));
    if (only.length) conf.only = [...new Set(only)];
  }
  if (r.keep && typeof r.keep === "object" && !Array.isArray(r.keep)) {
    const keep: Record<string, number> = {};
    for (const [id, n] of Object.entries(r.keep)) if (typeof n === "number" && Number.isFinite(n) && n >= 1 && itemIds(id)) keep[id] = Math.floor(n);
    if (Object.keys(keep).length) conf.keep = keep;
  }
  if (r.stacks && typeof r.stacks === "object" && !Array.isArray(r.stacks)) {
    const stacks: Record<string, number> = {};
    for (const [id, n] of Object.entries(r.stacks)) if (typeof n === "number" && Number.isFinite(n) && n >= 1 && itemIds(id)) stacks[id] = Math.floor(n);
    if (Object.keys(stacks).length) conf.stacks = stacks;
  }
  if (Array.isArray(r.refuse)) {
    const refuse = r.refuse.filter((x): x is string => typeof x === "string" && itemIds(x));
    if (refuse.length) conf.refuse = [...new Set(refuse)];
  }
  if (typeof r.crew === "number" && Number.isInteger(r.crew) && r.crew >= 0 && r.crew <= 200) conf.crew = r.crew;
  if (typeof r.beds === "number" && Number.isInteger(r.beds) && r.beds >= 0) conf.beds = r.beds;
  if (r.hand === true) conf.hand = true;
  if (typeof r.stopAt === "number" && Number.isFinite(r.stopAt) && r.stopAt >= 1) conf.stopAt = Math.floor(r.stopAt);
  if (r.stopAts && typeof r.stopAts === "object" && !Array.isArray(r.stopAts)) {
    const stopAts: Record<string, number> = {};
    for (const [id, n] of Object.entries(r.stopAts)) if (typeof n === "number" && Number.isFinite(n) && n >= 1 && itemIds(id)) stopAts[id] = Math.floor(n);
    if (Object.keys(stopAts).length) conf.stopAts = stopAts;
  }
  if (Array.isArray(r.recipes)) {
    const recipes = r.recipes.filter((x): x is string => typeof x === "string");
    if (recipes.length) conf.recipes = [...new Set(recipes)];
  }
  return Object.keys(conf).length ? conf : undefined;
}

// ---------- the flow counters ----------

/** The pieces on a path tile fade with this time constant: about "the last minute". */
const tau = (rules: Rules) => rules.settings.windowSeconds;

/** `n` pieces went over the path tile `key`. */
export function bumpTraffic(s: GameState, rules: Rules, key: string, n: number) {
  const t = (s.traffic ??= {});
  const old = t[key];
  const v = old ? old[0] * Math.exp(-(s.time - old[1]) / tau(rules)) : 0;
  t[key] = [v + n, s.time];
}

/** The pieces over a path tile in the last minute (about). */
export function trafficAt(s: GameState, rules: Rules, key: string): number {
  const e = s.traffic?.[key];
  return e ? e[0] * Math.exp(-(s.time - e[1]) / tau(rules)) : 0;
}

/** Forgets the tiles whose number faded away, and the deliveries older than the window. */
export function pruneFlow(s: GameState, rules: Rules) {
  if (s.trips?.length && s.trips[0].t < s.time - rules.settings.windowSeconds) s.trips = s.trips.filter((e) => e.t >= s.time - rules.settings.windowSeconds);
  if (s.traffic && Math.floor(s.time) % 20 === 0) {
    for (const [k, e] of Object.entries(s.traffic)) if (e[0] * Math.exp(-(s.time - e[1]) / tau(rules)) < 0.05 || !s.paths[k]) delete s.traffic[k];
  }
}

/** A carrier of `relay` put `n` pieces down. */
export function recordTrip(s: GameState, relay: number, n: number) {
  if (n > 0) (s.trips ??= []).push({ t: s.time, relay, n });
}
