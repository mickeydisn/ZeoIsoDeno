/**
 * The night as it goes (ARENAS.md 4): the monsters that come again, the orders, the fires, what a block gives to who
 * stands by it, and how one thing leads to the next. A block burnt down does no more what it did. Pure.
 */
import type { Beast } from "../beasts/arena.ts";
import type { Drop, Site } from "../haul/round.ts";
import { walk } from "../walk.ts";
import type { Contest } from "./contest.ts";
import { gains } from "./gifts.ts";
import type { Block, Spot } from "./ground.ts";
import { type Arrival, beaten, PACE } from "./pace.ts";
import { about, type Nest } from "./plan.ts";

/** Seconds: before fallen monsters come again, one stands to cleanse a nest, a workshop works, before its sparks. */
const AGAIN = 30, CLEANSE = 1.2, WORKS = 4, HEATS = 8;
/** Tiles about a block: a nest is cleansed, one has its bonus. Seconds more on the night. */
const BY = 2.6, MORE = 30;
/** Tiles from a home a monster frightens its people. */
const FRIGHT = 5;
/** The share of a block that is ash at which it has burnt down. */
const BURNT = 0.6;
/** What an order pays more that was kept warm, brought by the good way, or in the order worth gold. */
const FINE = 1.5;
const GOODS = ["wood", "stone", "grain", "cloth"];
export interface NestNow { at: Nest; beasts: Beast[]; cleansed: boolean; gone: boolean; still: number; wait: number; came: number; /** Not arrived yet (pace.ts). */ held: boolean }
export interface Order {
  maker: Block;
  from: Block[];
  /** In: its goods go to the workshop; works; out: what it made goes to a store. */
  stage: "later" | "in" | "works" | "out" | "done" | "gone";
  /** Its parcels, once it arrives. */
  loads: { id: string; n: number; from: Site }[];
  wait: number;
  out: { item: string; to: Site[] };
  /** Its parcels were kept warm, or taken in the order worth gold: it pays more. */
  fine: boolean;
  /** What is made. */
  says: string;
}
/** `when`: Infinity while it has not arrived; `laid`: its hour by the plan. */
export interface Fire { block: Block; when: number; laid?: number; state: "later" | "on" | "out" | "burnt"; since: number }
export interface Night {
  nests: NestNow[];
  orders: Order[];
  fires: Fire[];
  /** The blocks burnt down, by their lot. */
  gone: Set<number>;
  /** The bonuses that gave their time, by lot. */
  timed: Set<number>;
  /** The homes whose people hide, by their place in `parade.homes`. */
  hid: Set<number>;
  /** The homes whose people have not come yet (pace.ts): how many, by their place in `parade.homes`. */
  later: Map<number, number>;
  /** The order whose way is laid, and its stage. */
  led: string;
}

const d = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const up = (b: Beast): boolean => b.life > 0 && b.state !== "away";

/** The things that ask for the hero near it just now: houses on fire, bands of monsters that fight, guards after it. The farthest of the bands last. */
export function askingOf(c: Contest): { kind: "fire" | "guard" | "band"; far: number; group?: number }[] {
  const near = (p: Spot) => d(p, c.hero) < c.grand.limits.near;
  const out: ReturnType<typeof askingOf> = [];
  for (const lot of c.blaze.alit) {
    const cell = c.blaze.cells.find((o) => o.lot === lot && o.state === "fire" && near(o));
    if (cell) out.push({ kind: "fire", far: d(cell, c.hero) });
  }
  if (c.awake.mission && c.watch.keepers.some((k) => k.mood === "chase" && near(k))) out.push({ kind: "guard", far: 0 });
  const bands = new Map<number, number>();
  for (const b of c.arena.beasts) if (up(b) && b.state !== "rest" && b.state !== "home" && near(b)) bands.set(b.group, Math.min(bands.get(b.group) ?? 99, d(b, c.hero)));
  out.push(...[...bands].sort((a, b) => a[1] - b[1]).map(([group, far]) => ({ kind: "band" as const, far, group })));
  return out;
}
/** Whether something more may begin there: far from the hero, or not too much asks for it already. */
const room = (c: Contest, at: Spot) => d(at, c.hero) >= c.grand.limits.near || askingOf(c).length < c.grand.limits.asking;

/** A monster comes at its nest, and waits there; not while there are too many. */
function calls(c: Contest, n: NestNow): void {
  if (c.arena.beasts.filter(up).length + n.beasts.length > c.grand.limits.monsters || !room(c, n.at)) return;
  const spots = about(c.grand, n.at, 2);
  n.beasts.forEach((b, i) => {
    const p = spots[i * 3 % Math.max(1, spots.length)] ?? n.at;
    c.arena.call(b, walk(c.arena.grid, p, 0, 0, b.half));
    b.state = "rest";
  });
  n.still = n.wait = 0, n.came++;
}

export const siteOf = (c: Contest, b: Block): Site | undefined => c.haul.sites.find((s) => Math.hypot(s.roof.x - b.mid.x, s.roof.y - b.mid.y) < 0.01);

/** Parcels show up at a block, for another. */
function parcels(c: Contest, tag: number, item: string, from: Site, to: Site, n: number): void {
  const { haul } = c, twist = haul.place.twist;
  const drop: Drop = { tag, item, from, to, n, left: n, got: 0, gold: twist === "rush" && tag === 0, warm: twist === "warm" && from.sort === "work" ? 25 : 0 };
  haul.drops.push(drop);
  if (haul.drone && !haul.drone.drop && n > 1) haul.drone.drop = drop, haul.drone.full = false, drop.left--;
  haul.events.push("spawn");
}

/** The orders, with the real recipes of the workshops; their goods start at the stores. */
function orders(c: Contest): Order[] {
  const { plan, haul } = c, out: Order[] = [];
  const stores = plan.keeps.map((k) => ({ block: k.block, site: siteOf(c, k.block)! })).filter((s) => s.site);
  for (const { block } of plan.makers) {
    const maker = siteOf(c, block), others = stores.filter((s) => s.block !== block);
    if (!maker || !others.length) continue;
    const near = others.toSorted((a, b) => haul.far(maker, a.site) - haul.far(maker, b.site));
    const what = block.does.find((e) => e.id === "makes")!.what ?? "", recipe = haul.book.recipes[what] ?? haul.book.recipes[`=${what}`];
    const made = recipe?.out[0].id ?? GOODS[(out.length + 1) % GOODS.length];
    const needs = (recipe?.in ?? [{ id: GOODS[out.length % GOODS.length], n: 2 }]).slice(0, c.grand.limits.parcels).map((i) => ({ id: i.id, n: 1 }));
    if (needs.length < c.grand.limits.parcels) needs[0].n = c.grand.limits.parcels;
    if (haul.place.twist === "steam" && !needs.some((i) => i.id === "coal")) needs.push({ id: "coal", n: 1 });
    const at = needs.map((_, k) => near[k % Math.min(2, near.length)]), from = at.map((s) => s.block);
    const loads = needs.map(({ id, n }, k) => ({ id, n, from: at[k].site }));
    // (a map that has rounds: one parcel each to two stores)
    const far = near.slice(haul.place.order.includes("r") ? -2 : -1).map((s) => s.site);
    out.push({ maker: block, from, loads, stage: "later", wait: 0, fine: false, out: { item: made, to: far }, says: recipe?.name ?? block.name });
  }
  return out;
}

export function nightOf(c: Contest): Night {
  const { plan, arena, blaze, haul } = c;
  const nests = plan.nests.map((at, i): NestNow => ({ at, beasts: arena.beasts.filter((b) => b.group === i + 1), cleansed: false, gone: false, still: 0, wait: 0, came: 0, held: true }));
  const night: Night = { nests, orders: [], fires: [], gone: new Set(), timed: new Set(), hid: new Set(), later: new Map(), led: "" };
  // the water of the quarter is that of its blocks
  blaze.wells.splice(0, blaze.wells.length, ...plan.water.map((w) => ({ x: w.x, y: w.y, z: c.ground(w.x, w.y) })));
  blaze.later = [];
  for (const f of plan.fires.toSorted((a, b) => a.when - b.when)) if (blaze.cells.some((o) => o.lot === f.block.lot && o.stuff !== "fuel")) night.fires.push({ block: f.block, when: Infinity, laid: f.when, state: "later", since: 0 });
  if (c.awake.haul) night.orders = orders(c), haul.events.length = 0;
  return night;
}

/** What may arrive one by one (pace.ts), each held back until then. The guards are held by the pace itself. */
export function arrives(c: Contest): Arrival[] {
  const { night, parade, blaze, haul, arena, plan } = c, out: Arrival[] = [];
  for (const n of night.nests) out.push({ kind: "nest", done: () => beaten(n), open: () => n.gone ? null : (n.held = false, calls(c, n), n.at) });
  const boss = arena.beasts.find((b) => b.role === "boss");
  if (boss) out.push({ kind: "boss", done: () => boss.life <= 0, open: () => (arena.call(boss, plan.boss!), boss.state = "rest", plan.boss!) });
  if (c.awake.feast) parade.homes.forEach((door, i) => {
    if (!door.folk) return;
    night.later.set(i, door.folk), door.folk = 0;
    out.push({
      kind: "home", done: () => !door.folk,
      open: () => {
        const folk = night.later.get(i);
        if (!folk) return null;
        return night.later.delete(i), door.folk = folk, door;
      },
    });
  });
  night.orders.forEach((o, tag) => out.push({
    kind: "order", done: () => o.stage === "done" || o.stage === "gone",
    open: () => {
      if (o.stage !== "later") return null;
      o.stage = "in";
      for (const l of o.loads) parcels(c, tag, l.id, l.from, siteOf(c, o.maker)!, l.n);
      return o.loads[0].from;
    },
  }));
  for (const f of night.fires) out.push({
    kind: "fire", done: () => f.state === "out" || f.state === "burnt",
    open: (now) => {
      if (f.state !== "later") return null;
      f.when = now ? f.laid! : blaze.time + PACE.lead;
      blaze.later.push({ when: f.when, at: blaze.cells.findIndex((o) => o.lot === f.block.lot && o.stuff !== "fuel"), told: false }), blaze.later.sort((a, b) => a.when - b.when);
      return f.block.door;
    },
  });
  return out;
}

/** A fire more, at a workshop that heats up. */
function heats(c: Contest, b: Block): void {
  const { blaze, night } = c, at = blaze.cells.findIndex((o) => o.lot === b.lot && o.stuff !== "fuel");
  if (!c.awake.fire || at < 0 || night.fires.length > c.grand.limits.burns || !b.does.some((e) => e.id === "spark")) return;
  const when = blaze.time + HEATS;
  night.fires.push({ block: b, when, state: "later", since: 0 });
  blaze.later.push({ when, at, told: false }), blaze.later.sort((a, b) => a.when - b.when);
}

/** What is asked and still open. */
const asks = (c: Contest) => c.goals.filter((g) => g.main && !g.done);
/** Only the fires are left: the next one is known, and shown. */
export const fireNext = (c: Contest): Fire | undefined => {
  const open = asks(c);
  return open.length === 1 && open[0].id === "fires" ? c.night.fires.filter((f) => f.state === "later" && f.when < Infinity).sort((a, b) => a.when - b.when)[0] : undefined;
};
/** The fewer goals are left, the sooner their next fire or band comes: the player never waits for something to do. */
export function hurries(c: Contest): void {
  const open = asks(c), pause = c.grand.limits.soon[open.length - 1];
  if (pause === undefined) return;
  const { blaze, night } = c;
  if (open.some((g) => g.id === "fires") && !blaze.alit.size && blaze.later.length) {
    const next = blaze.later[0], fire = night.fires.filter((f) => f.state === "later").sort((a, b) => a.when - b.when)[0], when = Math.min(next.when, blaze.time + pause);
    if (fire && when < next.when) next.when = fire.when = when;
  }
  // (a nest whose last band has come waits for the hero to cleanse it)
  if (open.some((g) => g.id === "nests") && !night.nests.some((n) => n.beasts.some(up))) {
    for (const n of night.nests) if (!n.held && !n.cleansed && !n.gone && n.came < c.grand.limits.waves) n.wait = Math.min(n.wait, pause);
  }
}

/** Before the fire goes on: one that is due waits while there is no room for it. */
export function holds(c: Contest, dt: number): void {
  const { blaze } = c;
  hurries(c);
  let burning = blaze.alit.size;
  for (const l of blaze.later) {
    if (l.when > blaze.time + dt + 0.01) break;
    if (burning < c.grand.limits.fires && room(c, blaze.cells[l.at])) {
      burning++;
      continue;
    }
    const f = c.night.fires.find((f) => f.state === "later" && f.block.lot === blaze.cells[l.at].lot);
    l.when += c.grand.limits.wait;
    if (f) f.when = l.when;
  }
  blaze.later.sort((a, b) => a.when - b.when);
}

function burns(c: Contest, dt: number): void {
  const { night, blaze } = c;
  for (const f of night.fires) {
    if (f.state === "out" || f.state === "burnt") continue;
    if (f.state === "later") {
      if (night.gone.has(f.block.lot)) f.state = "burnt";
      else if (blaze.time >= f.when) f.state = "on", c.events.push("fire");
      continue;
    }
    f.since += dt;
    if (night.gone.has(f.block.lot)) f.state = "burnt";
    else if (f.since > 0.5 && !blaze.cells.some((o) => o.lot === f.block.lot && (o.state === "fire" || o.coals > 0))) f.state = "out", c.did("fire", "fire", f.block.mid);
  }
}

/** Link 9: what a block did is over once it is burnt down. */
function ruins(c: Contest): void {
  const { night, blaze, parade, watch, haul, plan } = c;
  const all = new Map<number, [number, number]>();
  for (const o of blaze.cells) if (o.lot >= 0) {
    const own = all.get(o.lot) ?? all.set(o.lot, [0, 0]).get(o.lot)!;
    own[0]++, own[1] += o.state === "ash" || o.state === "gone" ? 1 : 0;
  }
  for (const [lot, [tiles, ash]] of all) {
    if (night.gone.has(lot) || ash <= tiles * BURNT) continue;
    night.gone.add(lot), c.links.add(9), c.events.push("ruin");
    const block = c.grand.blocks[lot];
    c.arena.gifts = c.arena.gifts.filter((g) => g.lot !== lot);
    for (const n of night.nests) if (n.at.block === block && !n.cleansed) n.gone = true;
    plan.homes.forEach((h, i) => h.block === block && (parade.homes[i].folk = 0, night.later.delete(i)));
    plan.nooks.forEach((n, i) => n.block === block && (parade.nooks[i].folk = 0));
    plan.loot.forEach((p, i) => {
      if (p.block !== block || watch.loot[i].got >= 1) return;
      c.lostLoot.add(i), Object.assign(watch.loot[i], { x: -99, y: -99, got: 0 });
    });
    night.orders.forEach((o, tag) => {
      if (o.stage === "done" || (o.maker !== block && !((o.stage === "in" || o.stage === "later") && o.from.includes(block)))) return;
      o.stage = "gone", haul.drops = haul.drops.filter((p) => p.tag !== tag);
      if (haul.hero) haul.hero.arms = haul.hero.arms.filter((p) => p.tag !== tag);
      if (haul.drone?.drop?.tag === tag) haul.drone.drop = null;
    });
    for (let i = blaze.wells.length - 1; i >= 0; i--) if (plan.water.some((w) => w.block === block && w.x === blaze.wells[i].x && w.y === blaze.wells[i].y)) blaze.wells.splice(i, 1);
  }
}

/** What its map lays for a delivery (haul/hazards.ts) is laid for the order one is at: that of the parcels in the arms, else of those one is led to. */
function leads(c: Contest): void {
  const { haul } = c, to = haul.hero!.arms[0] ? null : haul.goal(), one = haul.hero!.arms[0] ?? haul.drops.find((p) => p.left > 0 && p.from === to?.site);
  if (one?.tag === undefined) return;
  const own = haul.drops.filter((p) => p.tag === one.tag && p.got < p.n), key = `${one.tag} ${c.night.orders[one.tag].stage}`;
  if (key === c.night.led || !own.length) return;
  c.night.led = key, haul.hazards.begins(own);
}
/** The current fails: posts to light again, or the breaker where there is no room for them. */
function breaks(c: Contest): void {
  const { haul } = c;
  haul.broken = haul.sites.find((s) => s.sort === "power") ?? null;
  if (haul.broken && !haul.hazards.fails(haul.broken, false)) haul.hazards.posts = [];
}

function works(c: Contest, dt: number): void {
  const { night, haul } = c;
  leads(c);
  night.orders.forEach((o, tag) => {
    const own = haul.drops.filter((p) => p.tag === tag);
    if (o.stage === "in" && own.every((p) => p.got >= p.n)) {
      o.fine ||= own.some((p) => p.gold);
      o.stage = "works", o.wait = WORKS, haul.drops = haul.drops.filter((p) => p.tag !== tag), c.events.push("make");
      // the current fails when a workshop starts
      if (haul.place.twist === "cuts") breaks(c);
      heats(c, o.maker);
    } else if (o.stage === "works" && !haul.broken && (o.wait -= dt) <= 0) {
      o.stage = "out", o.out.to.forEach((to) => parcels(c, tag, o.out.item, siteOf(c, o.maker)!, to, 1)), c.events.push("made");
    } else if (o.stage === "out" && own.every((p) => p.got >= p.n)) {
      o.stage = "done", haul.drops = haul.drops.filter((p) => p.tag !== tag);
      const warm = own.some((p) => p.warm > 0), way = haul.hazards.reward().points > 0;
      c.did("haul", "order", o.out.to[0], o.fine || own.some((p) => p.gold) || warm || way ? FINE : 1);
      if (warm) gains(c, "time", "Encore chaud !");
      else if (o.fine) gains(c, "time", "Livraison d’or !");
      else if (way) gains(c, "time", "Bon chemin !");
    }
  });
}

function monsters(c: Contest, dt: number): void {
  for (const n of c.night.nests) {
    if (n.held || n.cleansed || n.gone) continue;
    if (n.beasts.some(up)) {
      n.still = 0, n.wait = AGAIN;
      continue;
    }
    n.still = d(c.hero, n.at) < BY * c.scale ? n.still + dt : 0;
    if (n.still >= CLEANSE && n.came >= c.grand.limits.waves) n.cleansed = true, c.events.push("cleansed"), c.did("dungeon", "nest", n.at);
    else if ((n.wait -= dt) <= 0) calls(c, n);
  }
}

/** Too much asks for the hero: the farthest bands hold their blows. */
export function calms(c: Contest): void {
  c.held.clear();
  for (const a of askingOf(c).slice(c.grand.limits.asking)) if (a.group !== undefined) c.held.add(a.group);
  for (const b of c.arena.beasts) if (c.held.has(b.group)) b.cool = Math.max(b.cool, 0.6);
}

/** A house that wakes makes noise: the monsters of the nearest nest come there. */
export function noise(c: Contest, at: Spot): void {
  const near = c.night.nests.filter((n) => !n.held && !n.cleansed && !n.gone).sort((a, b) => d(a.at, at) - d(b.at, at))[0];
  if (!near || !room(c, at)) return;
  for (const b of near.beasts) if (b.life > 0 && b.state === "rest") b.home = { x: at.x, y: at.y }, b.state = "home";
  if (!near.beasts.some(up)) near.wait = Math.min(near.wait, 3);
}

/** Guests of a home with monsters near it hide, and come out once these are beaten. */
function frights(c: Contest): void {
  const { parade, plan, night } = c, beasts = c.arena.beasts.filter(up);
  plan.homes.forEach((home, i) => {
    const door = parade.homes[i], near = beasts.some((b) => d(b, home) < FRIGHT * c.scale), hid = night.hid.has(i);
    if (near && !hid && door.folk > 0) night.hid.add(i), parade.shelters(door, plan.shelters[i]), c.events.push("hide");
    else if (!near && hid) night.hid.delete(i), parade.shelters(door, null);
  });
}

/** What a block gives to who stands by it. */
function gives(c: Contest, dt: number): void {
  const { plan, night, hero } = c, man = c.blaze.hero!;
  const by = <T extends Spot & { block: Block }>(all: readonly T[]) => all.filter((a) => !night.gone.has(a.block.lot) && d(a, hero) < BY * c.scale);
  // (no block gives water: the tank fills by itself, slowly)
  if (!plan.water.length) man.water = Math.min(man.holds, man.water + dt / 30);
  for (const { what, block } of by(plan.helps)) {
    if (what === "water" && c.awake.fire && man.holds < 2) man.holds = man.water = 2, gains(c, "water", "Réservoir doublé !");
    else if (what === "time" && !night.timed.has(block.lot)) night.timed.add(block.lot), c.clock += MORE, gains(c, "time", `+${MORE} s de nuit`);
  }
}

export function grows(c: Contest, dt: number): void {
  ruins(c);
  burns(c, dt);
  works(c, dt);
  monsters(c, dt);
  frights(c);
  gives(c, dt);
}
