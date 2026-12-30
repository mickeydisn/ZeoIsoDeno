/**
 * The archives of a long game (longGame.ts), to study why a city waits (waits.ts). One JSON line a sample, `t` in minutes:
 * - `reserves.jsonl`, every 5 minutes: where each thing is. `r` in the reserves of the city, `l` far (reserves and
 *   workshops of the outposts), `s` in workshop outputs, `e` in workshop inputs, `c` on sites and orders, `p` carried
 *   (people, trains, bag); `room` left in the reserves, `garde` what the mayor wants to keep, `faits`, `pris` since the last line.
 * - `ateliers.jsonl`, every 5 minutes: each trade, and the workshops that made nothing for more than 5 minutes (the
 *   samples where all their people rest do not count).
 * - `commandes.jsonl`: the life of each ordered block (commande, payee, chantier, bati, rendue, disparue; effacee: the mayor gave it and no quarter ever had it); `depuis`: minutes since ordered.
 * It also says when a production is blocked (`stalled`): what `--blocked` of longGame.ts stops on.
 */
import { placesOf, wantedOf } from "../../../../libs/engine/game/conf.ts";
import { stateOf } from "../../../../libs/engine/game/people/crewShown.ts";
import { unitsOf } from "../../../../libs/engine/game/growing/lookup.ts";
import type { Brain } from "../../../../libs/engine/game/mayor/brain.ts";
import type { Hands } from "../../../../libs/engine/game/mayor/act/hands.ts";
import { makersOf, ordered } from "../../../../libs/engine/game/mayor/know/forecast.ts";
import { makerOf } from "../../../../libs/engine/game/mayor/know/plan.ts";
import { City } from "../../../../libs/engine/game/mayor/see/city.ts";
import { tradeOf } from "../../../../libs/engine/game/mayor/place/gates.ts";
import { STORE_STACK, stacksTotal } from "../../../../libs/engine/game/goods/stacks.ts";
import type { Citizen, Placed, Stack } from "../../../../libs/engine/game/types.ts";

export const WORK_EVERY = 10, SHEET_EVERY = 300, STALL_EVERY = 60, IDLE_LISTED = 300;
const min = (s: number) => Math.round(s / 6) / 10;

// ---------- the life of the ordered blocks ----------

/** A quarter at one moment: its units ordered and grown, how many of the ordered are paid, its working parts by kind. */
export interface Quarter {
  id: number;
  build: string;
  order: string[];
  done: string[];
  paid: number;
  parts: Map<string, { n: number; built: boolean }>;
}
interface Unit {
  at: number;
  wish?: string;
  paid?: true;
}
export type OrderEvent = { t: number; quoi: "commande" | "payee" | "chantier" | "bati" | "rendue" | "disparue"; q: number; build: string; kind: string; envie?: string; depuis: number };

const tally = (list: string[]) => list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>());

export class Orders {
  private was = new Map<number, Quarter>();
  private units = new Map<string, Unit[]>();
  /** Grown as a site, not built yet. */
  private sites: { q: number; build: string; kind: string; unit: Unit }[] = [];
  private lostAt = -1;
  private begun = false;

  step(t: number, quarters: Quarter[], lost: readonly { at: number; what: string }[], wish: (build: string, kind: string) => string | undefined = () => undefined): OrderEvent[] {
    const out: OrderEvent[] = [], now = new Map(quarters.map((q) => [q.id, q]));
    const gaveBack = tally(lost.filter((x) => x.at > this.lostAt).map((x) => x.what));
    this.lostAt = Math.max(this.lostAt, ...lost.map((x) => x.at));
    const say = (quoi: OrderEvent["quoi"], q: { id: number; build: string }, kind: string, u: Unit) =>
      out.push({ t: min(t), quoi, q: q.id, build: q.build, kind, ...(u.wish ? { envie: u.wish } : {}), depuis: min(t - u.at) });
    for (const id of new Set([...this.was.keys(), ...now.keys()])) {
      const a = this.was.get(id), b = now.get(id), head = b ?? a!;
      const o0 = tally(a?.order ?? []), o1 = tally(b?.order ?? []), d0 = tally(a?.done ?? []), d1 = tally(b?.done ?? []);
      for (const kind of new Set([...o0.keys(), ...o1.keys(), ...d1.keys()])) {
        const key = `${id} ${kind}`, list = this.units.get(key) ?? [], name = `${head.build}.${kind}`;
        const before = o0.get(kind) ?? 0, after = o1.get(kind) ?? 0, grew = b && a ? Math.max(0, (d1.get(kind) ?? 0) - (d0.get(kind) ?? 0)) : 0;
        const added = Math.max(0, after - before + grew);
        for (let i = 0; i < added; i++) {
          const u: Unit = { at: t, wish: wish(head.build, kind) };
          list.push(u);
          if (this.begun) say("commande", head, kind, u);
        }
        let left = before + added - after;
        for (let i = 0; i < Math.min(grew, left); i++) {
          const u = list.shift() ?? { at: t }, part = b!.parts.get(kind);
          if (!u.paid) u.paid = true, say("payee", head, kind, u);
          if (part) say("chantier", head, kind, u);
          if (part && !part.built) this.sites.push({ q: id, build: head.build, kind, unit: u });
          else say("bati", head, kind, u);
        }
        left -= Math.min(grew, left);
        // those paid are the first ones: what leaves unbuilt is rather the last
        for (let i = 0; i < left; i++) {
          const u = list.pop() ?? { at: t }, back = (gaveBack.get(name) ?? 0) > 0;
          if (back) gaveBack.set(name, gaveBack.get(name)! - 1);
          say(back ? "rendue" : "disparue", head, kind, u);
        }
        list.length ? this.units.set(key, list) : this.units.delete(key);
      }
      if (!b) continue;
      const paid = tally(b.order.slice(0, b.paid));
      for (const [kind, n] of paid) {
        for (const u of (this.units.get(`${id} ${kind}`) ?? []).slice(0, n)) if (!u.paid) u.paid = true, say("payee", b, kind, u);
      }
    }
    // ordered and given back between two looks: seen in `lost` only
    for (const [name, n] of gaveBack) {
      const [build, kind] = name.split("."), id = quarters.find((q) => q.build === build)?.id ?? -1;
      for (let i = 0; i < n && this.begun; i++) for (const quoi of ["commande", "rendue"] as const) say(quoi, { id, build }, kind, { at: t, wish: wish(build, kind) });
    }
    this.sites = this.sites.filter((x) => {
      const part = now.get(x.q)?.parts.get(x.kind);
      if (part?.built) say("bati", { id: x.q, build: x.build }, x.kind, x.unit);
      else if (!part) say("disparue", { id: x.q, build: x.build }, x.kind, x.unit);
      return !!part && !part.built;
    });
    this.was = now, this.begun = true;
    return out;
  }
}

function quartersOf(p: Hands): Quarter[] {
  const out = new Map<number, Quarter>();
  for (const q of p.s.placed) {
    if (q.grow) out.set(q.id, { id: q.id, build: q.build, order: unitsOf(q.grow.order?.units ?? []), done: unitsOf(q.grow.done), paid: q.grow.order?.paid?.length ?? 0, parts: new Map() });
  }
  for (const q of p.s.placed) if (q.part) out.get(q.part.of)?.parts.set(q.part.kind, { n: q.part.n, built: q.built });
  return [...out.values()];
}

// ---------- what is blocked ----------

/** Since when each thing is wanted and not made. `made`: pieces made since the start of the game. */
export class Stall {
  private seen = new Map<string, { since: number; made: number }>();

  step(t: number, items: { item: string; made: number }[]): Map<string, number> {
    const next = new Map<string, { since: number; made: number }>();
    for (const { item, made } of items) {
      const was = this.seen.get(item);
      next.set(item, was && was.made === made ? was : { since: t, made });
    }
    this.seen = next;
    return new Map([...next].map(([item, x]) => [item, x.since]));
  }
}

export interface Blocked {
  item: string;
  cause: string;
  by?: string;
  since: number;
  text: string;
}

/** What the goal in hand waits for and that was not made for `limit` seconds of that goal, while a workshop for it stands or is ordered. What serves later goals may wait. */
function stalled(p: Hands, b: Brain, stall: Stall, limit: number): Blocked | undefined {
  const goal = b.know.goals[0]?.id, links = (b.know.outlook?.links ?? []).filter((l) => {
    if (l.goal !== goal || l.need <= 0 || l.cause === "enough" || l.cause === "research" || p.have(l.item) >= l.need) return false;
    const def = makerOf(p, l.item)?.def;
    return makersOf(b.know, l.item).length > 0 || (!!def && ordered(b.know, def) > 0);
  });
  const since = stall.step(p.s.time, links.map((l) => ({ item: `${goal} ${l.item}`, made: p.s.stats.produced[l.item] ?? 0 })));
  for (const l of links) {
    const at = since.get(`${goal} ${l.item}`)!;
    if (p.s.time - at < limit) continue;
    const makers = makersOf(b.know, l.item), def = makers[0] ? p.def(makers[0].build) : makerOf(p, l.item)!.def;
    const held = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
    const inputs = (def.workshop?.in ?? []).map((c) => `${c.id} réserves ${p.stored(c.id)}, sorties ${p.shelved(c.id)}, aux ateliers ${makers.reduce((n, q) => n + held(q.input, c.id), 0)}`);
    const crew = makers.reduce((n, q) => n + p.crew(q.id).length, 0), places = makers.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
    return {
      item: l.item, cause: l.cause, by: l.by, since: at,
      text: `${l.item} : rien fait depuis ${min(p.s.time - at)} min, cause ${l.cause}${l.by ? ` (${l.by})` : ""}, besoin ${l.need}, stock ${p.have(l.item)} ; entrées : ${inputs.join(" ; ") || "aucune"} ; ${makers.filter((q) => q.built).length} atelier(s) debout sur ${makers.length}, ${crew}/${places} personnes`,
    };
  }
}

// ---------- what suivi.jsonl adds ----------

/** People by broad activity. */
export function jobsOf(p: Hands): Record<string, number> {
  const out: Record<string, number> = { porteurs: 0, charretiers: 0, ateliers: 0, postes: 0, etudes: 0, libres: 0 };
  for (const z of p.s.citizens) {
    const q = p.at(z.job), def = q && p.def(q.build);
    const key = !def ? "libres" : def.role === "relay" ? def.carry ? "charretiers" : "porteurs" : def.workshop ? "ateliers" : def.role === "school" ? "etudes" : def.extractor || def.role === "post" || def.role === "nursery" ? "postes" : "autres";
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

/** What is not there yet in the whole chain of the first goal, slowest first. */
export function chainOf(b: Brain) {
  const goal = b.know.goals[0]?.id;
  return (b.know.outlook?.links ?? []).filter((l) => l.goal === goal && l.have < l.need && l.cause !== "enough").slice(0, 12)
    .map((l) => ({ item: l.item, cause: l.cause, ...(l.by ? { by: l.by } : {}), besoin: Math.round(l.need), stock: Math.round(l.have) }));
}

// ---------- the sheets ----------

/** Where each thing is; zero fields and empty things are left out. */
function reservesOf(p: Hands, b: Brain, was: { made: Record<string, number>; used: Record<string, number> }) {
  const at = new Map<string, Record<string, number>>(), city = new City(p), reserves = city.reserves(), inCity = new Set(reserves.map((q) => q.id));
  const put = (id: string, k: string, n: number) => {
    if (!n) return;
    const a = at.get(id) ?? {};
    a[k] = (a[k] ?? 0) + n;
    at.set(id, a);
  };
  const add = (k: string, list?: readonly Stack[]) => list?.forEach((x) => put(x.id, k, x.n));
  let taken = 0;
  for (const q of p.s.placed) {
    const def = p.def(q.build), far = !inCity.has(q.id) && p.land.isOutpost(q);
    add(inCity.has(q.id) ? "r" : far || def.role === "depot" ? "l" : "s", q.store);
    add(far ? "l" : "s", q.by);
    add(q.grow || !q.built || def.stages || q.rise ? "c" : "e", q.input);
    add("c", q.grow?.order?.got);
    add("c", q.rise?.got);
    if (inCity.has(q.id)) for (const x of q.store) taken += Math.ceil(x.n / STORE_STACK);
  }
  for (const z of [...p.s.citizens, ...p.s.robots ?? []]) if (z.carry) put(z.carry.id, "p", z.carry.n);
  for (const t of p.s.mono?.trains ?? []) add("p", t.cargo);
  add("p", p.s.inventory.slots);
  const { produced, consumed } = p.s.stats;
  for (const id in produced) put(id, "faits", produced[id] - (was.made[id] ?? 0));
  for (const id in consumed) put(id, "pris", consumed[id] - (was.used[id] ?? 0));
  for (const [id, n] of b.know.outlook?.keep ?? []) if (Math.round(n)) put(id, "garde", Math.round(n));
  for (const [id, a] of at) {
    const room = p.roomOf(id, reserves);
    if (room) a.room = room;
  }
  was.made = { ...produced }, was.used = { ...consumed };
  return { places: { pris: taken, total: reserves.reduce((n, q) => n + stacksTotal(p.def(q.build), q), 0) }, articles: Object.fromEntries(at) };
}

const producer = (p: Hands, q: Placed): boolean => {
  const d = p.def(q.build);
  return q.built && (!!d.workshop || !!d.extractor || d.role === "nursery");
};
const WORKING = ["workshop", "post", "nursery", "relay", "school", "trade"];
const HAULING = ["toSource", "toWork", "toStore", "handle"];

interface Trade {
  seen: number;
  work: number;
  waits: Record<string, number>;
}
interface Idle {
  /** Seconds without making anything, rests left out. */
  idle: number;
  whys: Record<string, number>;
}

export class Archive {
  private orders = new Orders();
  private stall = new Stall();
  private trades = new Map<string, Trade>();
  private idle = new Map<number, Idle>();
  private was = { made: {} as Record<string, number>, used: {} as Record<string, number> };
  private built: Record<string, number> = {};
  private sheet = -1;
  private stalls = 0;
  private last = 0;
  /** Orders the mayor says he gave, not seen in any quarter yet, and the last one read. */
  private told: { what: string; why: string; at: number }[] = [];
  private heard = -1;
  private first = true;

  /** `limit`: seconds after which a production is blocked (0: never). */
  constructor(private write: (file: string, o: unknown) => void, private limit: number) {}

  /** Every `WORK_EVERY` seconds of the game; says what is blocked, if anything is. */
  look(p: Hands, b: Brain): Blocked | undefined {
    const t = p.s.time, dt = this.first ? 0 : t - this.last;
    this.last = t;
    if (this.first) this.was = { made: { ...p.s.stats.produced }, used: { ...p.s.stats.consumed } }, this.built = { ...p.s.stats.produced };
    this.first = false;
    this.work(p, dt);
if (this.heard < 0) this.heard = t;
    for (const c of b.choices) if (c.at > this.heard && c.done && p.rules.builds.some((d) => d.grows?.kinds.some((k) => `${d.id}.${k.id}` === c.what))) this.told.push({ what: c.what, why: c.why, at: c.at });
    this.heard = Math.max(this.heard, ...b.choices.map((c) => c.at));
    for (const e of this.orders.step(t, quartersOf(p), p.quarters.lost, (build, kind) => b.choices.findLast((c) => c.done && c.what === `${build}.${kind}` && c.at > t - 120)?.why)) {
      this.write("commandes.jsonl", e);
      const i = e.quoi === "commande" ? this.told.findIndex((x) => x.what === `${e.build}.${e.kind}`) : -1;
      if (i >= 0) this.told.splice(i, 1);
    }
    for (const x of this.told.filter((x) => t - x.at > 60)) this.write("commandes.jsonl", { t: min(t), quoi: "effacee", bloc: x.what, envie: x.why, depuis: min(t - x.at) });
    this.told = this.told.filter((x) => t - x.at <= 60);
    if (Math.floor(t / SHEET_EVERY) !== this.sheet) {
      this.sheet = Math.floor(t / SHEET_EVERY);
      this.write("reserves.jsonl", { t: min(t), age: p.s.age, ...reservesOf(p, b, this.was) });
      this.write("ateliers.jsonl", { t: min(t), age: p.s.age, ...this.shops(p) });
    }
    if (this.limit && t >= this.stalls) {
      this.stalls = t + STALL_EVERY;
      return stalled(p, b, this.stall, this.limit);
    }
  }

  /** Who really works, and which workshops make nothing. */
  private work(p: Hands, dt: number): void {
    const from = p.s.time - dt, made = new Set(p.s.stats.recent.flatMap((e) => e.kind === "in" && e.t >= from && e.from !== undefined ? [e.from] : []));
    for (const q of p.s.placed) {
      const def = p.def(q.build);
      if (!q.built || !WORKING.includes(def.role) && !def.workshop && !def.extractor) continue;
      const crew: readonly Citizen[] = p.crew(q.id), key = tradeOf(def);
      let trade = this.trades.get(key);
      if (!trade) this.trades.set(key, trade = { seen: 0, work: 0, waits: {} });
      let busy = false, resting = 0;
      for (const z of crew) {
        const state = stateOf(z), works = state === "work" || (def.role === "relay" && !z.why && HAULING.includes(z.phase));
        trade.seen++;
        if (works) trade.work++, busy = true;
        if (state === "rest") resting++;
        if (z.why) trade.waits[z.why.code] = (trade.waits[z.why.code] ?? 0) + 1;
      }
      if (!producer(p, q)) continue;
      if (busy || made.has(q.id) || q.conf?.off || (!crew.length && !wantedOf(def, q))) {
        this.idle.delete(q.id);
        continue;
      }
      const x = this.idle.get(q.id) ?? { idle: 0, whys: {} };
      this.idle.set(q.id, x);
      if (crew.length && resting === crew.length) continue;
      x.idle += dt;
      const whys = crew.length ? crew.flatMap((z) => z.why?.code ?? []) : [q.enough ? "enough_stock" : "personne"];
      for (const code of whys) x.whys[code] = (x.whys[code] ?? 0) + 1;
    }
  }

  private shops(p: Hands) {
    const metiers = new Map<string, { n: number; places: number; voulus: number; gens: number; off: number; eteint: number; item?: string }>();
    const bloques: object[] = [], stacks = (list: Stack[]) => Object.fromEntries(list.map((x) => [x.id, x.n]));
    for (const q of p.s.placed) {
      const def = p.def(q.build);
      if (!q.built || !WORKING.includes(def.role) && !def.workshop && !def.extractor) continue;
      const key = tradeOf(def), crew = p.crew(q.id);
      const m = metiers.get(key) ?? { n: 0, places: 0, voulus: 0, gens: 0, off: 0, eteint: 0, item: def.workshop?.out[0].id ?? def.extractor?.item };
      metiers.set(key, m);
      m.n++, m.places += placesOf(def, q), m.voulus += wantedOf(def, q), m.gens += crew.length;
      if (q.conf?.off) m.off++;
      if (crew.some((z) => z.why?.code === "no_power")) m.eteint++;
      const x = this.idle.get(q.id);
      if (x && x.idle > IDLE_LISTED) {
        const why = Object.entries(x.whys).sort((a, c) => c[1] - a[1])[0]?.[0] ?? "";
        bloques.push({ id: q.id, build: q.build, x: q.x, y: q.y, depuis: min(x.idle), pourquoi: why, entree: stacks(q.input), sortie: stacks(q.store) });
      }
    }
    const share = (n: number, of: number) => Math.round(100 * n / Math.max(1, of)) / 100;
    const out = Object.fromEntries([...metiers].map(([key, { item, off, eteint, ...m }]) => {
      const x = this.trades.get(key), faits = item ? (p.s.stats.produced[item] ?? 0) - (this.built[item] ?? 0) : 0;
      return [key, {
        ...m, travail: share(x?.work ?? 0, x?.seen ?? 0), ...(x && Object.keys(x.waits).length ? { attend: Object.fromEntries(Object.entries(x.waits).map(([c, n]) => [c, share(n, x.seen)])) } : {}),
        ...(faits ? { faits } : {}), ...(off ? { off } : {}), ...(eteint ? { eteint } : {}),
      }];
    }));
    this.trades.clear();
    this.built = { ...p.s.stats.produced };
    return { metiers: out, bloques };
  }
}
