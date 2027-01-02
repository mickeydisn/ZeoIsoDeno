/**
 * Carrying by age (`settings.ageWork`): each thing goes through the storage quarter of its age, by the carriers of that
 * quarter. Which quarter that is, the carriers each one needs, and where one more storage would spare the most walking.
 */
import { placesOf } from "../../conf.ts";
import { tradeItems } from "../../carriers/homeStore.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import { kindOf } from "../../growing/lookup.ts";
import { carryOf, speedOf } from "../../research/effects.ts";
import { outCapOf } from "../../goods/workshopStock.ts";
import { ageWorkOf, bandOf, carriesItem } from "../../rules/ageBands.ts";
import { buildOf } from "../../rules/lookup.ts";
import { itemAge } from "../../sites/levels.ts";
import type { BuildDef, Placed } from "../../types.ts";
import { dist } from "../../common.ts";
import { waysTo } from "../place/gates.ts";
import { HABITS, BY_AGE } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";

/** The relay blocks of the storage quarters. */
export const relayWays = ({ p }: Knowledge) => waysTo(p.rules, p.def("relay"));

/** The build of the quarter of a block ("": a building on its own). */
const homeOf = ({ p }: Knowledge, q: Placed): string => q.part ? p.at(q.part.of)?.build ?? "" : q.grow ? q.build : "";

/** The storage quarter whose carriers take `item`: the one of its age; else one that stands and lists it. */
export function storeFor(k: Knowledge, item: string): BuildDef | undefined {
  const { p } = k, age = itemAge(p.rules, item);
  const ways = relayWays(k).map((w) => w.grow).filter((g) => carriesItem(p.rules, g, item));
  const own = ways.find((g) => { const [from, to] = bandOf(p.rules, g); return age >= from && age <= to; });
  const stands = (g: BuildDef) => p.quarters.of(g.id).length > 0;
  return own && stands(own) ? own : ways.find(stands) ?? own;
}

/** The reserves of the storage quarters of this sort. */
export const depotsOf = (k: Knowledge, id: string): Placed[] => k.reserves().filter((d) => homeOf(k, d) === id);

/** Does `item` lie in the workshops with no room left for it in the storage of its age? */
export function bandStuck(k: Knowledge, item: string): boolean {
  const { p } = k;
  if (!ageWorkOf(p.rules) || p.shelved(item) < STORE_STACK) return false;
  const def = storeFor(k, item), depots = def ? depotsOf(k, def.id) : [];
  return depots.length > 0 && p.roomOf(item, depots) < STORE_STACK;
}

/** Somebody who makes or takes things of a storage, and how much he counts. */
export interface User {
  at: Placed;
  weight: number;
}

export interface Band {
  /** The pieces a minute of each user (a workshop only ordered counts for one). */
  users: User[];
  /** Carriers for what moves and waits. */
  need: number;
}

/** The items each building and each block on order makes or takes, with the pieces a minute for the planned people. */
function flows(k: Knowledge, crewOf: (q: Placed) => number, yieldOf: (def: BuildDef, item: string) => number) {
  const { p } = k, c = { s: p.s, rules: p.rules, events: [] }, out: { at: Placed; item: string; pieces: number }[] = [];
  for (const q of p.s.placed) {
    if (p.land.isOutpost(q)) continue;
    const def = p.def(q.build), w = def.workshop;
    if (q.built && w) {
      const crew = crewOf(q), base = yieldOf(def, w.out[0].id);
      for (const x of [...w.out, ...w.in]) out.push({ at: q, item: x.id, pieces: crew * base * x.n / w.out[0].n });
    }
    if (q.built && def.school) for (const item of tradeItems(c, q, def)) out.push({ at: q, item, pieces: 0 });
    for (const u of q.grow?.order?.units ?? []) {
      const work = kindOf(def.grows!, u.kind)?.gives?.work?.build, shop = work ? buildOf(p.rules, work)?.workshop : undefined;
      for (const x of shop ? [...shop.out, ...shop.in] : []) out.push({ at: q, item: x.id, pieces: 0 });
    }
  }
  return out;
}

/** Tiles from `at` to the nearest of `depots`. */
const reach = (at: Placed, depots: Placed[]): number => Math.max(10, Math.min(...depots.map((d) => dist(d, at))));

/** The carriers a load a minute takes over so many tiles. */
const handsFor = ({ p }: Knowledge, loads: number, tiles: number): number =>
  loads * (HABITS.know.ways * tiles / speedOf(p.s, p.rules) + HABITS.know.handle) / 60 / HABITS.know.awake;

const loadOf = ({ p }: Knowledge, at: Placed): number =>
  Math.max(1, Math.min(HABITS.know.loaded * carryOf(p.s, p.rules), outCapOf(p.s, p.rules, at) || Infinity));

/** What each sort of storage needs, by what moves between its users and it, and what lies waiting that it has room for. */
export function bandsNeeded(k: Knowledge, crewOf: (q: Placed) => number, yieldOf: (def: BuildDef, item: string) => number): Map<string, Band> {
  const { p } = k, out = new Map<string, Band>(), hands = new Map<string, number>();
  const stores = new Map<string, string | undefined>();
  const storeOf = (item: string) => stores.get(item) ?? stores.set(item, storeFor(k, item)?.id).get(item);
  const band = (id: string) => out.get(id) ?? out.set(id, { users: [], need: 0 }).get(id)!;
  const all = k.reserves();
  for (const { at, item, pieces } of flows(k, crewOf, yieldOf)) {
    const id = storeOf(item);
    if (!id) continue;
    band(id).users.push({ at, weight: pieces || 1 });
    const own = depotsOf(k, id);
    if (pieces && all.length) hands.set(id, (hands.get(id) ?? 0) + handsFor(k, pieces / loadOf(k, at), reach(at, own.length ? own : all)));
  }
  // what waits and has somewhere to go
  const waiting = new Map<string, number>();
  for (const q of p.s.placed) {
    if (!q.built || p.land.isOutpost(q) || !p.def(q.build).workshop) continue;
    for (const x of [...q.store, ...q.by ?? []]) waiting.set(x.id, (waiting.get(x.id) ?? 0) + x.n);
  }
  for (const [item, n] of waiting) {
    const id = storeOf(item);
    if (id && n > 0 && out.has(id) && p.roomOf(item, depotsOf(k, id)) >= STORE_STACK) hands.set(id, (hands.get(id) ?? 0) + n / BY_AGE.backlog / HABITS.act.porterRoom);
  }
  for (const [id, b] of out) b.need = Math.max(1, Math.ceil((hands.get(id) ?? 0) * HABITS.act.porterRoom - 0.15));
  // no more carriers than their share of the people, but one at least for each storage
  const sum = [...out.values()].reduce((n, b) => n + b.need, 0), most = Math.max(out.size, p.s.citizens.length * HABITS.act.porterShare);
  if (sum > most) for (const b of out.values()) b.need = Math.max(1, Math.floor(b.need * most / sum));
  return out;
}

/** The places of carriers of a sort of storage: standing and ordered. */
export function relayPlaces(k: Knowledge, id: string): { built: number; coming: number; crew: number } {
  const { p } = k, kinds = new Set(relayWays(k).filter((w) => w.grow.id === id).map((w) => w.kind.id));
  let built = 0, coming = 0, crew = 0;
  for (const q of p.s.placed) {
    if (p.land.isOutpost(q)) continue;
    if (q.build === id) for (const u of q.grow?.order?.units ?? []) if (kinds.has(u.kind)) coming += u.n;
    if (q.built && p.def(q.build).role === "relay" && !p.def(q.build).carry && homeOf(k, q) === id) built += placesOf(p.def(q.build), q), crew += k.crew(q);
  }
  return { built, coming, crew };
}

/** The user by whom one more storage would spare the most carriers (`now`: the reserves it has), and how many. */
export function hubOf(k: Knowledge, band: Band, now: Placed[]): { at: Placed; spared: number } | undefined {
  const { p } = k;
  const far = now.length ? band.users.map((u) => reach(u.at, now)) : band.users.map(() => 1000);
  let best: { at: Placed; spared: number } | undefined;
  for (const { at } of band.users) {
    if (p.land.isOutpost(at)) continue;
    const spared = band.users.reduce((n, u, i) => {
      const tiles = Math.max(10, dist(at, u.at));
      return tiles < far[i] ? n + handsFor(k, u.weight / loadOf(k, u.at), far[i]) - handsFor(k, u.weight / loadOf(k, u.at), tiles) : n;
    }, 0);
    if (!best || spared > best.spared) best = { at, spared };
  }
  return best;
}
