/**
 * The accounts of a game, stage by stage: a stage ends when a research is done and at the end of each day. Each line of
 * etapes.jsonl says what the game really did in that stage (`real`) and what the graph of the rules says the same end
 * uses take (`graph`), with the same numbers: minutes, pieces picked, made, carried from one place to another, used.
 */
import type { Citizen, GameEvent, GameState, Placed, Stack } from "../../../../libs/engine/game/types.ts";
import { clockOf } from "../../../../libs/engine/game/day/clock.ts";
import { onBreak } from "../../../../libs/engine/game/day/rules.ts";
import { carryOf } from "../../../../libs/engine/game/research/effects.ts";
import { idealOf, sources, wantsOfStudy } from "../../../../libs/engine/game/mayor/know/ideal.ts";
import { tradeOf } from "../../../../libs/engine/game/mayor/place/gates.ts";
import type { Player } from "../../../../libs/server/play/player.ts";

export type Count = Record<string, number>;
/** Loads, pieces, seconds from pick-up to put-down, tiles in a straight line. */
export type Way = [trips: number, pieces: number, seconds: number, tiles: number];
/** Where a load goes: picked to a reserve, workshop to reserve, reserve to workshop, workshop to workshop, reserve to site. */
export const KINDS = ["gather", "store", "feed", "move", "site"] as const;
export type Kind = typeof KINDS[number];

export interface Side {
  minutes: number;
  picked: Count;
  made: Count;
  /** By item: what the workshops took, and the end uses. `grown`: what the quarters took to grow and to rise; `lost`: what nobody could keep. */
  used: { shops: Count; sites: Count; grown: Count; studies: Count; meals: Count; lost: Count };
  moved: Record<Kind, Record<string, Way>>;
  /** Minutes of people. */
  work: { posts: number; shops: number; carriers: number };
}

export interface Stage {
  why: "tech" | "day";
  /** The researches done, or the day that ends. */
  what: string;
  from: number;
  to: number;
  day: number;
  age: number;
  people: number;
  real: Side & {
    /** "carpenter > grow_store2 plank": the loads from one place to another. */
    links: Record<string, Way>;
    /** What came without being picked nor made: dug out, traded, given back. */
    came: Count;
    /** What the mayor carried itself: taken from, put down in. */
    mayor: { taken: Count; put: Count };
    /** Minutes of people, by what they do: at it, on a break, waiting, and in all. */
    time: Record<string, { all: number; busy: number; rest: number; wait: number }>;
    /** Pieces in the reserves and in the workshops at the end. */
    stock: Count;
    shops: Count;
  };
  graph: Side;
  /** The price of the researches of this stage alone, with nothing held. */
  tech?: Side;
}

const emptyWays = (): Record<Kind, Record<string, Way>> => ({ gather: {}, store: {}, feed: {}, move: {}, site: {} });
const plus = (to: Count, id: string, n: number) => to[id] = (to[id] ?? 0) + n;
const way = (to: Record<string, Way>, key: string, n: number, seconds: number, tiles: number) => {
  const x = to[key] ??= [0, 0, 0, 0];
  x[0]++, x[1] += n, x[2] += seconds, x[3] += tiles;
};
const less = (a: Count, b: Count): Count => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] ?? 0)]).filter(([, n]) => n as number > 1e-6));
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Streets against the straight line; tiles between a place of work and its reserve when the town has none yet; share of the day at work. */
const BEND = 1.25, NEAR = 12, AWAKE = 0.8;

const r2 = (_: string, v: unknown) => typeof v === "number" ? Math.round(v * 100) / 100 : v;

export class Ledger {
  private real!: Stage["real"];
  private start = { time: 0, day: 0, produced: {} as Count, consumed: {} as Count, has: {} as Count, peopleTime: 0 };
  /** What the growth of the quarters and their levels are paid with. */
  private building: Set<string>;
  private held = new Map<number, { item: string; n: number; at: number; from?: Placed; walk?: number }>();
  private hauling = new Set<number>();
  private last: number;

  /** Listens to all that `p` does from now on. */
  constructor(private p: Player, private file: string) {
    Deno.writeTextFileSync(file, "");
    this.last = p.s.time;
    this.building = new Set(p.rules.builds.flatMap((b) => b.grows ? JSON.stringify(b.grows).match(/"id":"[a-z_0-9]+"/g)!.map((x) => x.slice(6, -1)) : []).filter((id) => p.rules.items.some((i) => i.id === id)));
    this.open();
    const send = p.send.bind(p);
    p.send = (a) => {
      const was = p.s, events = send(a);
      // (an answer of the generator is sent within a send: it was counted by itself)
      this.look(was, p.s, events, a.type === "tick");
      return events;
    };
  }

  private open() {
    const { s } = this.p;
    this.real = { minutes: 0, picked: {}, made: {}, used: { shops: {}, sites: {}, grown: {}, studies: {}, meals: {}, lost: {} }, moved: emptyWays(), work: { posts: 0, shops: 0, carriers: 0 }, links: {}, came: {}, mayor: { taken: {}, put: {} }, time: {}, stock: {}, shops: {} };
    this.start = { time: s.time, day: clockOf(s.time, this.p.rules.settings, s.clockStart).day, produced: { ...s.stats.produced }, consumed: { ...s.stats.consumed }, has: this.holds(), peopleTime: 0 };
    this.counted = { ...s.stats.consumed };
  }

  private counted: Count = {};

  /** All the pieces there are: reserves, workshops, sites, those carried, the bag of the mayor. */
  private holds(): Count {
    const { p } = this, out: Count = {};
    for (const q of p.s.placed) {
      for (const list of [q.store, q.input ?? [], q.rise?.got ?? [], q.grow?.order?.got ?? [], q.by ?? []]) for (const x of list) plus(out, x.id, x.n);
    }
    for (const z of [...p.s.citizens, ...p.s.robots ?? []]) if (z.carry) plus(out, z.carry.id, z.carry.n);
    for (const { id } of p.rules.items) if (p.held(id)) plus(out, id, p.held(id));
    return out;
  }

  /** What was used since the last look, by who took it: the log of the last minute tells the building. */
  private uses(s: GameState, studying: boolean) {
    const { rules } = this.p, foods = rules.settings.foods ?? [], now = s.stats.consumed;
    for (const id in now) {
      let left = now[id] - (this.counted[id] ?? 0);
      if (Math.abs(left) < 1e-9) continue;
      this.counted[id] = now[id];
      const { used } = this.real;
      // a price given back
      if (left < 0) {
        plus(used.sites, id, left);
        continue;
      }
      for (let i = s.stats.recent.length - 1; i >= 0 && left > 1e-9; i--) {
        const e = s.stats.recent[i];
        if (e.kind !== "out" || e.item !== id) continue;
        const n = Math.min(left, e.n), q = e.from === undefined ? undefined : this.at(s, e.from), def = q && this.p.def(q.build);
        left -= n;
        const to = def && (def.workshop || def.power) ? used.shops : foods.includes(id) ? used.meals : studying && rules.unlocks.some((u) => u.id === s.research?.unlock && u.cost.some((c) => c.id === id)) && (!def || !def.extractor) && e.n === 1 ? used.studies : used.sites;
        plus(to, id, n);
      }
      if (left > 1e-9) plus(foods.includes(id) ? used.meals : used.sites, id, left);
    }
  }

  private index?: { of: Placed[]; by: Map<number, Placed> };
  private at(s: GameState, id: number): Placed | undefined {
    if (this.index?.of !== s.placed) this.index = { of: s.placed, by: new Map(s.placed.map((q) => [q.id, q])) };
    return this.index.by.get(id);
  }

  /** Where somebody who has just loaded stands. */
  private source = (s: GameState, z: Citizen) => {
    const id = z.at ?? z.from;
    return id === undefined || id === null ? undefined : this.at(s, id);
  };

  private name = (q?: Placed) => q ? tradeOf(this.p.def(q.build)) : "?";

  private look(was: GameState, s: GameState, events: GameEvent[], tick: boolean) {
    const { p, real } = this;
    this.uses(s, !!(was.research ?? s.research));
    for (const e of events) {
      if (e.type === "taken") plus(real.mayor.taken, e.item, e.n);
      else if (e.type === "deposited") plus(real.mayor.put, e.item, e.n);
      if (e.type !== "delivered" && e.type !== "stored" && e.type !== "fed" && e.type !== "hauled") continue;
      const load = this.held.get(e.id);
      if (e.type === "hauled") {
        // (a load for a site is told twice: taken, then put down)
        if (!this.hauling.delete(e.id)) {
          this.hauling.add(e.id);
          continue;
        }
      }
      const to = this.at(s, e.type === "delivered" || e.type === "stored" ? e.depot : e.type === "fed" ? e.workshop : e.site), from = load?.from;
      const kind: Kind = e.type === "delivered" ? "gather" : e.type === "hauled" ? "site" : e.type === "fed" ? from && p.def(from.build).workshop ? "move" : "feed" : "store";
      const seconds = load ? s.time - (load.walk ?? load.at) : 0, tiles = from && to ? dist(from, to) : 0;
      way(real.moved[kind], e.item, e.n, seconds, tiles);
      way(real.links, `${this.name(from)} > ${this.name(to)} ${e.item}`, e.n, seconds, tiles);
      this.held.delete(e.id);
    }
    if (tick) {
      const dt = s.time - this.last;
      this.last = s.time;
      this.start.peopleTime += dt * s.citizens.length;
      for (const z of [...s.citizens, ...s.robots ?? []]) {
        const job = z.job === null ? undefined : this.at(s, z.job), def = job && p.def(job.build), had = this.held.get(z.id);
        if (!z.carry) this.held.delete(z.id);
        else if (!had || had.item !== z.carry.id) this.held.set(z.id, { item: z.carry.id, n: z.carry.n, at: s.time, from: def?.extractor ? job : this.source(s, z) });
        else {
          had.n = z.carry.n;
          if (z.phase === "toDepot") had.walk ??= s.time;
        }
        if (z.phase === "arriving") continue;
        const who = !job ? "free" : def!.role === "relay" ? "carriers" : def!.workshop ? "shops" : def!.extractor ? "posts" : "others";
        const x = real.time[who] ??= { all: 0, busy: 0, rest: 0, wait: 0 }, rest = onBreak(z), wait = !rest && (z.phase === "wait" || !!z.why);
        x.all += dt / 60, x[rest ? "rest" : wait ? "wait" : "busy"] += dt / 60;
      }
    }
    const done = events.flatMap((e) => e.type === "unlocked" ? [e.unlock] : []);
    if (done.length) this.close("tech", done);
    else if (tick && clockOf(s.time, p.rules.settings, s.clockStart).day !== this.start.day) this.close("day", [`${this.start.day}`]);
  }

  /** The end of a stage: one line, then the next one. */
  close(why: Stage["why"], what: string[]): void {
    const { p, real, start } = this, { s, rules } = p, minutes = (s.time - start.time) / 60;
    if (minutes < 0.05 && why === "day") return;
    const picks = new Set(rules.builds.flatMap((b) => b.extractor ? [b.extractor.item] : []));
    for (const [id, n] of Object.entries(less(start.produced, s.stats.produced))) plus(picks.has(id) ? real.picked : real.made, id, n);
    real.minutes = minutes;
    for (const k of ["posts", "shops", "carriers"] as const) real.work[k] = real.time[k]?.busy ?? 0;
    for (const item of rules.items) {
      const n = p.stored(item.id), k = p.shelved(item.id);
      if (n) real.stock[item.id] = n;
      if (k) real.shops[item.id] = k;
    }
    // the game does not count what the quarters take to grow: it is what was made, less what was used, less what there is
    const has = this.holds(), made = less(start.produced, s.stats.produced);
    for (const { id } of rules.items) {
      const gone = (start.has[id] ?? 0) + (made[id] ?? 0) - ((s.stats.consumed[id] ?? 0) - (start.consumed[id] ?? 0)) - (has[id] ?? 0);
      if (gone < -0.01) real.came[id] = -gone;
      else if (gone > 0.01) plus(this.building.has(id) ? real.used.grown : real.used.lost, id, gone);
    }
    const people = minutes ? start.peopleTime / 60 / minutes : s.citizens.length, ends: Count = {};
    for (const k of ["sites", "grown", "studies", "meals"] as const) for (const [id, n] of Object.entries(real.used[k])) plus(ends, id, n);
    for (const id in ends) if (ends[id] <= 0) delete ends[id];
    const techs = why === "tech" ? what.flatMap((id) => rules.unlocks.find((u) => u.id === id)?.auto ? [] : wantsOfStudy(rules, id, new Set(s.unlocks.filter((u) => u !== id)))) : [];
    const line: Stage = { why, what: what.join(" "), from: start.time / 60, to: s.time / 60, day: start.day, age: s.age, people, real, graph: graphOf(p, ends, people), ...(techs.length ? { tech: graphOf(p, techs.reduce<Count>((n, c) => (plus(n, c.id, c.n), n), {}), people) } : {}) };
    Deno.writeTextFileSync(this.file, JSON.stringify(line, r2) + "\n", { append: true });
    this.open();
  }
}

/** What these end uses take on the graph: all that must be picked, made and carried for them, and the time of the people. */
export function graphOf(p: Player, ends: Count, people: number): Side {
  const { s, rules } = p, foods = rules.settings.foods ?? [], wants: Stack[] = Object.entries(ends).map(([id, n]) => ({ id, n }));
  const ideal = idealOf(wants, { people: Math.max(1, people), source: sources(rules, s.age) }), depots = p.depots(), load = Math.max(1, carryOf(s, rules)), speed = rules.settings.citizenSpeed;
  const out: Side = { minutes: 0, picked: {}, made: {}, used: { shops: {}, sites: {}, grown: {}, studies: {}, meals: {}, lost: {} }, moved: emptyWays(), work: { posts: 0, shops: 0, carriers: 0 } };
  // the ways are those of this town: from the places of each trade to the nearest reserve
  const away = new Map<string, number[]>();
  for (const q of s.placed) {
    const def = p.def(q.build);
    if (!q.built || !depots.length || (!def.extractor && !def.workshop)) continue;
    (away.get(tradeOf(def)) ?? away.set(tradeOf(def), []).get(tradeOf(def))!).push(Math.min(...depots.map((d) => dist(d, q))));
  }
  const tiles = (trade?: string) => {
    const list = trade ? away.get(trade) : undefined;
    return list?.length ? list.reduce((a, b) => a + b, 0) / list.length : NEAR;
  };
  const carry = (kind: Kind, item: string, n: number, d: number) => {
    const trips = Math.ceil(n / load - 1e-9), seconds = trips * d * BEND / speed;
    out.moved[kind][item] = [trips, n, seconds, trips * d];
    // (and the empty way back)
    out.work[kind === "gather" ? "posts" : "carriers"] += 2 * seconds / 60;
  };
  const taken = new Map<string, { n: number; way: number }>();
  for (const { item, need, people: hands, source } of ideal.shares.values()) {
    const def = source.def, trade = def && tradeOf(def), d = tiles(trade), work = hands * ideal.minutes;
    if (def?.workshop) {
      out.made[item] = need;
      out.work.shops += work;
      if (!source.side) for (const c of source.takes) {
        plus(out.used.shops, c.id, c.n * need);
        const x = taken.get(c.id) ?? taken.set(c.id, { n: 0, way: 0 }).get(c.id)!;
        x.n += c.n * need, x.way += c.n * need * d;
      }
      carry("store", item, need, d);
    } else if (def?.extractor) {
      out.picked[item] = need;
      out.work.posts += work;
      carry("gather", item, need, d);
    } else {
      // (made by hand by the mayor, or taken on the ground)
      out[source.hand ? "made" : "picked"][item] = need;
      for (const c of source.takes) plus(out.used.shops, c.id, c.n * need);
    }
  }
  for (const [item, x] of taken) carry("feed", item, x.n, x.way / x.n);
  for (const { id, n } of wants) {
    plus(foods.includes(id) ? out.used.meals : out.used.sites, id, n);
    if (!foods.includes(id)) carry("site", id, n, NEAR);
  }
  out.minutes = (out.work.posts + out.work.shops + out.work.carriers) / Math.max(1, people * AWAKE);
  return out;
}
