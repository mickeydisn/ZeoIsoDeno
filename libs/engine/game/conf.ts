/**
 * The settings of a building (Placed.conf) and the flow counters.
 *
 *   applyConf(rules, p, set)   -> the refusal (code and numbers) or null; changes `p.conf` when it is fine
 *   isOff / priorityOf / accepts / keptOf    what the citizens and the carriers read
 *   bumpTraffic / recordTrip   the counters behind the flow view (tiles, relays)
 *
 * Pure and small: the reducer (state.ts) turns a refusal into the player's message, and frees the
 * citizen of a building that was switched off.
 */
import { buildOf } from "./rules.ts";
import type { BuildConf, BuildConfSet, BuildDef, GameState, Placed, Rules } from "./types.ts";

/** The roles where a citizen works (they can be switched off and given a priority). */
const WORKING = ["post", "workshop", "relay", "school"];

export const isOff = (p: Placed): boolean => p.conf?.off === true;

/** 0, 1 (normal) or 2. */
export const priorityOf = (p: Placed): number => p.conf?.priority ?? 1;

/** Does the reserve `p` take this item from the posts and the carriers? (The hands put anything anywhere.) */
export const accepts = (p: Placed, item: string): boolean => !p.conf?.only || p.conf.only.includes(item);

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
    if (!WORKING.includes(def.role)) return notFor(def);
    if (set.off) conf.off = true;
    else delete conf.off;
  }
  if ("priority" in set && set.priority !== undefined) {
    if (set.priority !== 0 && set.priority !== 1 && set.priority !== 2) return { code: "unknown", vars: {} };
    if (!WORKING.includes(def.role)) return notFor(def);
    if (set.priority === 1) delete conf.priority;
    else conf.priority = set.priority;
  }
  if ("only" in set && set.only !== undefined) {
    if (def.role !== "depot") return notFor(def);
    if (set.only === null) delete conf.only;
    else if (!Array.isArray(set.only) || !set.only.every(known)) return { code: "unknown", vars: {} };
    else if (set.only.length === 0) delete conf.only; // nothing listed = no choice made = it takes everything
    else conf.only = [...new Set(set.only)];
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
  if ("stopAt" in set && set.stopAt !== undefined) {
    if (!def.workshop) return notFor(def);
    if (set.stopAt === null) delete conf.stopAt;
    else if (typeof set.stopAt !== "number" || !Number.isFinite(set.stopAt) || set.stopAt < 1) return { code: "unknown", vars: {} };
    else conf.stopAt = Math.floor(set.stopAt);
    delete p.enough; // the stock is looked at again at the next step
  }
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
  if (Array.isArray(r.only)) {
    const only = r.only.filter((x): x is string => typeof x === "string" && itemIds(x));
    if (only.length) conf.only = [...new Set(only)];
  }
  if (r.keep && typeof r.keep === "object" && !Array.isArray(r.keep)) {
    const keep: Record<string, number> = {};
    for (const [id, n] of Object.entries(r.keep)) if (typeof n === "number" && Number.isFinite(n) && n >= 1 && itemIds(id)) keep[id] = Math.floor(n);
    if (Object.keys(keep).length) conf.keep = keep;
  }
  if (typeof r.stopAt === "number" && Number.isFinite(r.stopAt) && r.stopAt >= 1) conf.stopAt = Math.floor(r.stopAt);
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
