/**
 * The places of the storages by age (`settings.ageWork`, documents/refonte-ages/metiers-par-age.md §8): the places
 * each thing may fill. They only cap the production limits (know/keep.ts, `capOf`): the storages stay open to all the
 * things of their age, for a list would keep their carriers from the rest. Every thing that moves gets one stack at least, then more by its wanted piles
 * (know/keep.ts, the figure of the production limits), those most used first; places left over go to those too. What
 * the player set (stacks, things crossed out, a way of exchange) is his and counts as he set it.
 */
import { STORE_STACK } from "../../goods/stacks.ts";
import { tradeItems } from "../../carriers/homeStore.ts";
import { kindOf } from "../../growing/lookup.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import { buildOf } from "../../rules/lookup.ts";
import { capacityByAge, itemAge } from "../../sites/levels.ts";
import type { Placed } from "../../types.ts";
import { dist } from "../../common.ts";
import { STOCKS } from "../know/habits.ts";
import { keepOf, pilesOf } from "../know/keep.ts";
import type { Knowledge } from "../know/knowledge.ts";

/** Tiles one more stack of the same thing in one storage counts for: its piles spread over the storages. */
const SPREAD = 20;

/** The stacks of one sort of places of a storage, not given out yet. */
interface Slot {
  depot: Placed;
  age: number;
  accepts?: readonly string[];
  free: number;
}

interface Thing {
  id: string;
  age: number;
  want: number;
  use: number;
  need: number;
  /** Those who make or take it. */
  at: Placed[];
}

/** What moves in the city, and who makes or takes it. A by-product only has `left` true. */
function moving(k: Knowledge): Map<string, { at: Placed[]; left: boolean }> {
  const { p } = k, c = { s: p.s, rules: p.rules, events: [] }, out = new Map<string, { at: Placed[]; left: boolean }>();
  const add = (id: string, at?: Placed, left = false) => {
    const x = out.get(id) ?? out.set(id, { at: [], left }).get(id)!;
    x.left &&= left;
    if (at) x.at.push(at);
  };
  for (const q of p.s.placed) {
    for (const x of [...q.store, ...q.by ?? [], ...q.input ?? []]) if (x.n > 0) add(x.id, undefined, true);
    if (p.land.isOutpost(q)) continue;
    const def = p.def(q.build);
    if (q.built && (def.workshop || def.school || def.extractor)) {
      const made = new Set(def.workshop?.out.slice(1).map((o) => o.id));
      for (const id of tradeItems(c, q, def)) add(id, q, made.has(id));
    }
    for (const u of q.grow?.order?.units ?? []) {
      const work = kindOf(def.grows!, u.kind)?.gives?.work?.build, w = work ? buildOf(p.rules, work) : undefined;
      for (const x of w?.workshop ? [...w.workshop.out, ...w.workshop.in] : []) add(x.id, q);
    }
  }
  for (const z of p.s.citizens) if (z.carry && z.carry.n > 0) add(z.carry.id, undefined, true);
  return out;
}

/** The things the trains bring to a storage where their line ends: it keeps a place for them (lever/trains/lines.ts). */
function brought({ p }: Knowledge): Map<number, string[]> {
  const out = new Map<number, string[]>(), mono = p.s.mono;
  for (const line of mono?.lines ?? []) {
    const take = line.orders[0]?.take;
    if (!Array.isArray(take)) continue;
    for (const o of line.orders) {
      const end = o.drop ? mono!.stations.find((x) => x.id === o.station)?.of : undefined;
      if (end === undefined) continue;
      for (const q of [p.at(end), ...p.parts(end)]) if (q && p.def(q.build).role === "depot") out.set(q.id, take);
    }
  }
  return out;
}

/** The storages of the storage quarters, and whether each one is the mayor's to fill. */
function storages(k: Knowledge): { depot: Placed; mine: boolean }[] {
  const { p } = k;
  return p.s.placed.filter((q) => {
    const def = p.def(q.build);
    return q.built && def.role === "depot" && !!def.grows && !def.archive && !p.land.isOutpost(q);
  }).map((depot) => {
    return { depot, mine: !depot.conf?.stacks && !depot.conf?.flow && !depot.conf?.refuse && !depot.conf?.only };
  });
}

/** What each storage of the mayor should hold, and the stacks each age lacks. Null for a storage: left open to all. */
function shares(k: Knowledge, list: { depot: Placed; mine: boolean }[], things: Thing[]) {
  const { p } = k, slots: Slot[] = [], got = new Map<string, number>(), here = new Map<number, Record<string, number>>();
  const theirs = new Map<string, number>();
  for (const { depot, mine } of list) {
    if (!mine) {
      for (const [id, n] of Object.entries(depot.conf?.stacks ?? {})) theirs.set(id, (theirs.get(id) ?? 0) + n);
      continue;
    }
    here.set(depot.id, {});
    for (const x of capacityByAge(p.def(depot.build), depot)) {
      const free = Math.floor(x.places / STORE_STACK);
      if (free) slots.push({ depot, age: x.age, accepts: x.accepts, free });
    }
  }
  const fits = (s: Slot, t: Thing) => s.accepts ? s.accepts.includes(t.id) : s.age === Infinity || s.age === t.age;
  /** The tiles from each who makes or takes a thing to the nearest storage that has it. */
  const near = new Map<string, number[]>();
  /** The mean of those tiles if `d` had it too: each stack goes where it serves those still far (their carriers take it then). */
  const far = (t: Thing, d: Placed) => {
    if (!t.at.length) return 0;
    const was = near.get(t.id);
    return t.at.reduce((a, q, i) => a + Math.min(was?.[i] ?? Infinity, dist(q, d)), 0) / t.at.length;
  };
  /** One more stack of `t`, where it was, where it lies, else by those who use it. */
  const give = (t: Thing, only?: number): boolean => {
    let best: Slot | undefined, least = Infinity;
    for (const s of slots) {
      if (!s.free || !fits(s, t) || (only !== undefined && s.depot.id !== only)) continue;
      const mine = here.get(s.depot.id)![t.id] ?? 0, was = k.memory.stocks.given[s.depot.id]?.[t.id] ?? 0;
      const lies = s.depot.store.find((x) => x.id === t.id)?.n ?? 0;
      // (listed places first, then those of its age)
      const score = (s.accepts ? 0 : s.age === Infinity ? 2000 : 1000) * 10 - (was > mine ? 1000 : 0) - (lies > mine * STORE_STACK ? 500 : 0) + far(t, s.depot) + SPREAD * mine;
      if (score < least) best = s, least = score;
    }
    if (!best) return false;
    best.free--;
    const was = near.get(t.id);
    near.set(t.id, t.at.map((q, i) => Math.min(was?.[i] ?? Infinity, dist(q, best!.depot))));
    const to = here.get(best.depot.id)!;
    to[t.id] = (to[t.id] ?? 0) + 1;
    got.set(t.id, (got.get(t.id) ?? 0) + 1);
    return true;
  };
  for (const [depot, ids] of brought(k)) for (const t of things) if (ids.includes(t.id) && here.has(depot)) give(t, depot);
  const count = (t: Thing) => (got.get(t.id) ?? 0) + (theirs.get(t.id) ?? 0);
  // one each first, those with the fewest places to go before the others
  const places = (t: Thing) => slots.filter((s) => fits(s, t)).length;
  const homeless = new Set<number>();
  for (const t of things.filter(places).sort((a, b) => places(a) - places(b) || b.use - a.use)) if (!count(t) && !give(t)) homeless.add(t.age);
  // then more by need and use, each stack to the one with the most use for each stack it has; all the rest likewise
  for (const more of [false, true]) {
    const full = new Set<string>();
    for (;;) {
      let best: Thing | undefined, most = 0;
      for (const t of things) {
        if (full.has(t.id) || !count(t) || (!more && count(t) >= t.want)) continue;
        const n = t.use / count(t);
        if (n > most) best = t, most = n;
      }
      if (!best) break;
      if (!give(best)) full.add(best.id);
    }
  }
  const short = new Map<number, number>();
  for (const t of things) {
    const lacks = Math.max(homeless.has(t.age) && !count(t) ? 1 : 0, Math.ceil(t.need / STORE_STACK) - count(t));
    if (lacks > 0 && slots.some((s) => fits(s, t))) short.set(t.age, (short.get(t.age) ?? 0) + lacks);
  }
  // more things than places: the storages of that age stay open to all, as without the order
  const open = new Set(slots.filter((s) => homeless.has(s.age)).map((s) => s.depot.id));
  return { here, short, open };
}

export function shareOut(k: Knowledge): void {
  const { p } = k, note = k.memory.stocks, now = p.s.time;
  if (!STOCKS.on || !ageWorkOf(p.rules) || !k.outlook) return;
  const list = storages(k);
  const count = () => {
    k.given.clear();
    for (const { depot, mine } of list) for (const [id, n] of Object.entries((mine ? note.given[depot.id] : depot.conf?.stacks) ?? {})) k.given.set(id, (k.given.get(id) ?? 0) + n);
  };
  count();
  if (!list.some((x) => x.mine)) return;
  if (now - note.at < STOCKS.rest) return;
  const move = moving(k);
  note.at = now;
  const wanted = new Map(k.outlook.links.map((l) => [l.item, l]));
  const things = [...move].map(([id, x]): Thing => {
    let want = x.left ? 1 : pilesOf(k, id);
    // it falls for a difference of more than one stack only
    if (note.want[id] === want + 1) want = note.want[id];
    note.want[id] = want;
    const use = x.left ? 0.5 : 1 + Math.round(Math.log2(1 + (k.bill.need.get(id) ?? 0) / STORE_STACK + (wanted.get(id)?.want ?? 0) / 5) * 4);
    return { id, age: itemAge(p.rules, id), want, use, need: x.left ? 0 : keepOf(k, id), at: x.at };
  });
  const { here, short, open } = shares(k, list, things);
  for (const age of Object.keys(note.short)) if (!short.has(Number(age))) delete note.short[age];
  for (const age of short.keys()) note.short[age] ??= now;
  for (const { depot, mine } of list) {
    if (!mine) continue;
    note.given[depot.id] = open.has(depot.id) ? {} : here.get(depot.id)!;
  }
  count();
}
