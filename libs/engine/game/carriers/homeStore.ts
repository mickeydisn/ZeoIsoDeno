/**
 * Whose storage is whose, and who carries what (`settings.ageWork`, documents/refonte-ages/metiers-par-age.md §4).
 * The carriers of a quarter (its relays, robots too) are one group: their storages are the depots of that quarter, and
 * they carry the items of its band (`carriesItem`). A relay standing alone (or in a quarter with no depot) takes the
 * nearest depot no quarter's carriers own. A depot whose owners do not carry an item is served for that item, as if
 * theirs, by the nearest group that does. Worked out once a second for the town; without the setting nobody is held.
 */
import { carriers, isOff, placesOf } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { builtOf, kindAmong, ofKind, placedOf } from "../kinds.ts";
import { distanceBetween, reachable } from "../roads/links.ts";
import { ageWorkOf, bandOf, carriesItem } from "../rules/ageBands.ts";
import { buildOf } from "../rules/lookup.ts";
import { itemAge } from "../sites/levels.ts";
import { takes } from "../goods/stacks.ts";
import { intakeOf, tickedBuilds } from "../work/tableWork.ts";
import { feedOf, isDepot } from "../goods/carried.ts";
import type { BuildDef, Citizen, GameState, Placed, Rules } from "../types.ts";

export interface Group {
  /** The quarter, or the relay that stands alone. */
  id: number;
  /** The quarter whose band they carry; null: anything. */
  def: BuildDef | null;
  relays: number[];
  own: Set<number>;
  carried: Map<string, boolean>;
}

interface Town {
  rules: Rules;
  at: number;
  placed: number;
  groups: Group[];
  byRelay: Map<number, Group>;
  owners: Map<number, Group[]>;
  /** `depot|item`: who serves it when its owners do not carry it. */
  adopted: Map<string, Group | null>;
}

/** By the paths of the town (replaced when the player changes something). */
const TOWNS = new WeakMap<GameState["paths"], Town>();

const isRelay = (def: BuildDef | undefined): boolean => def?.role === "relay" && !def.carry;

/** The quarter of a relay, if it is a block of one. */
function quarterDef(s: GameState, rules: Rules, relay: Placed): BuildDef | null {
  const q = relay.part ? placedOf(s, relay.part.of) : relay;
  const def = q && buildOf(rules, q.build);
  return def?.grows ? def : null;
}

export function carries(c: Ctx, g: Group, item: string): boolean {
  let yes = g.carried.get(item);
  if (yes === undefined) g.carried.set(item, yes = !g.def || carriesItem(c.rules, g.def, item));
  return yes;
}

function build(c: Ctx): Town {
  const { s, rules } = c;
  const staffed = new Set(carriers(s).map((z) => z.job));
  const groups = new Map<number, Group>(), byRelay = new Map<number, Group>(), owners = new Map<number, Group[]>();
  for (const r of s.placed) {
    if (!r.built || !staffed.has(r.id) || isOff(r) || !isRelay(buildOf(rules, r.build))) continue;
    const id = r.part?.of ?? r.id;
    let g = groups.get(id);
    if (!g) groups.set(id, g = { id, def: quarterDef(s, rules, r), relays: [], own: new Set(), carried: new Map() });
    g.relays.push(r.id);
    byRelay.set(r.id, g);
  }
  const depots = builtOf(s, rules, "depot");
  const give = (g: Group, depot: number) => {
    g.own.add(depot);
    owners.set(depot, [...owners.get(depot) ?? [], g]);
  };
  for (const d of depots) {
    const g = groups.get(d.part?.of ?? d.id);
    if (g) give(g, d.id);
  }
  const quarters = new Set(owners.keys());
  for (const g of groups.values()) {
    if (g.own.size) continue;
    let best: Placed | null = null, least = Infinity, bestFree = false;
    for (const d of depots) {
      const len = distanceBetween(c, g.relays[0], d.id), free = !quarters.has(d.id);
      if (len === Infinity || (bestFree && !free) || (bestFree === free && len >= least)) continue;
      best = d, least = len, bestFree = free;
    }
    if (best) give(g, best.id);
  }
  return { rules, at: s.time, placed: s.placed.length, groups: [...groups.values()], byRelay, owners, adopted: new Map() };
}

function townOf(c: Ctx, relay?: number): Town {
  let t = TOWNS.get(c.s.paths);
  // a relay that just got its first carrier is not known yet
  if (!t || t.rules !== c.rules || t.placed !== c.s.placed.length || Math.abs(c.s.time - t.at) >= 1 || (relay !== undefined && !t.byRelay.has(relay))) {
    TOWNS.set(c.s.paths, t = build(c));
  }
  return t;
}

/** The group of a carrier; null: he is not held (no setting, not a carrier of a relay). */
export function groupOf(c: Ctx, cit: Citizen): Group | null {
  if (!ageWorkOf(c.rules) || cit.job === null) return null;
  const relay = placedOf(c.s, cit.job);
  if (!relay || !isRelay(buildOf(c.rules, relay.build))) return null;
  return townOf(c, relay.id).byRelay.get(relay.id) ?? null;
}

/** Is `depot` a storage of this group for `item` (its own, or one nobody else serves for this item)? */
export function isHis(c: Ctx, g: Group, depot: number, item: string): boolean {
  if (!carries(c, g, item)) return false;
  if (g.own.has(depot)) return true;
  const t = townOf(c);
  if (t.owners.get(depot)?.some((o) => carries(c, o, item))) return false;
  const key = `${depot}|${item}`;
  let who = t.adopted.get(key);
  if (who === undefined) {
    who = null;
    let least = Infinity;
    for (const o of t.groups) {
      if (!carries(c, o, item)) continue;
      for (const r of o.relays) {
        const len = distanceBetween(c, depot, r);
        if (len < least) least = len, who = o;
      }
    }
    t.adopted.set(key, who);
  }
  return who?.id === g.id;
}

/**
 * The linked depots (seen from `from`) this one may bring `item` to. A carrier: his storages that take it; none at
 * all for what is already in his hands: any reserve, so nobody keeps a load for ever.
 */
export function storesFor(c: Ctx, cit: Citizen, from: number, item?: string): readonly Placed[] {
  const all = kindAmong(c.s, c.rules, reachable(c, from), "depot");
  const g = groupOf(c, cit);
  if (!g) return all;
  const his = item === undefined ? [] : all.filter((d) => isDepot(c, d) && isHis(c, g, d.id, item) && takes(c.rules, d, item));
  return !his.length && cit.carry ? all : his;
}

/** An exchange between two reserves: one end is his storage. */
export function mayExchange(c: Ctx, cit: Citizen, source: number, dest: number, item: string): boolean {
  const g = groupOf(c, cit);
  return !g || isHis(c, g, source, item) || isHis(c, g, dest, item);
}

// ---------- for the mayor and the windows ----------

const ctxOf = (s: GameState, rules: Rules): Ctx => ({ s, rules, events: [] });

/** What a standing building makes or needs for its trade. */
export function tradeItems(c: Ctx, p: Placed, def: BuildDef): string[] {
  const ids: string[] = [];
  if (def.extractor) ids.push(def.extractor.item);
  if (def.workshop) {
    ids.push(...(intakeOf(c.rules, p)?.in ?? []).map((x) => x.id));
    for (const b of def.tableOf ? tickedBuilds(c.rules, p) : [def]) ids.push(...b.workshop!.out.map((x) => x.id));
  }
  if (def.school) ids.push(...(feedOf(c, p)?.in ?? []).map((x) => x.id));
  return ids;
}

/**
 * The items (and their ages) that standing workshops, schools and posts make or need and that no manned storage linked
 * to them carries. Empty without the setting.
 */
export function missingCarriers(s: GameState, rules: Rules): { ages: number[]; items: string[] } {
  const items = new Set<string>();
  if (ageWorkOf(rules)) {
    const c = ctxOf(s, rules), t = townOf(c), depots = builtOf(s, rules, "depot");
    for (const p of s.placed) {
      const def = buildOf(rules, p.build);
      if (!p.built || isOff(p) || !def || !(def.workshop || def.school || def.extractor)) continue;
      const near = reachable(c, p.id);
      for (const id of tradeItems(c, p, def)) {
        if (items.has(id)) continue;
        if (!t.groups.some((g) => depots.some((d) => near.has(d.id) && takes(rules, d, id) && isHis(c, g, d.id, id)))) items.add(id);
      }
    }
  }
  return { ages: [...new Set([...items].map((id) => itemAge(rules, id)))].sort((a, b) => a - b), items: [...items].sort() };
}

export interface AgeCarriers {
  /** The band of ages (`to`: Infinity for the last). */
  from: number;
  to: number;
  places: number;
  people: number;
  /** Pieces of these ages at the outputs and heaps of the workshops. */
  waiting: number;
}

/** The standing relays by storage band: their places and people, and how much waits to be carried. */
export function carriersByAge(s: GameState, rules: Rules): AgeCarriers[] {
  if (!ageWorkOf(rules)) return [];
  const bands = new Map<string, AgeCarriers>(), all = carriers(s);
  for (const r of ofKind(s, rules, "relay")) {
    if (!r.built || isOff(r)) continue;
    const def = buildOf(rules, r.build)!, quarter = quarterDef(s, rules, r);
    const [from, to] = quarter ? bandOf(rules, quarter) : [1, Infinity];
    const key = `${from}-${to}`;
    let b = bands.get(key);
    if (!b) bands.set(key, b = { from, to, places: 0, people: 0, waiting: 0 });
    b.places += def.robots ? def.porters ?? 1 : placesOf(def, r);
    b.people += all.filter((z) => z.job === r.id).length;
  }
  for (const p of ofKind(s, rules, "shop")) {
    if (!p.built) continue;
    for (const x of [...p.store, ...p.by ?? []]) {
      const age = itemAge(rules, x.id);
      for (const b of bands.values()) if (age >= b.from && age <= b.to) b.waiting += x.n;
    }
  }
  return [...bands.values()].sort((a, b) => a.from - b.from || a.to - b.to);
}
