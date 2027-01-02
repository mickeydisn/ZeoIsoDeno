/**
 * The great vault (ARENAS.md 4), of an arena with no Donjon: what its boss and its monsters are elsewhere. It stands there
 * from the first second, with one lock for each game of the arena, each opened by another gesture and in any order; once
 * they all are, its treasure is brought home, or runs away. Pure.
 */
import { fieldTo, type Field, follow } from "../beasts/field.ts";
import type { ActionId } from "../decks/types.ts";
import type { Keeper } from "../stealth/watch.ts";
import { SLIM, walk } from "../walk.ts";
import type { Contest } from "./contest.ts";
import type { Spot } from "./ground.ts";
import { about, hides } from "./plan.ts";

/** Tiles: a key is snatched from a guard, a thing is picked up, the vault is at hand, a slab is stepped on, one is home; how far home is at least. */
const SNATCH = 1.6, PICKS = 0.9, BY = 2.2, STEPS = 0.65, HOME = 2, AWAY = 14;
/** Seconds: to snatch the key, to cool the lock and for it to be hot again, before what fell is picked up, between two calls of the alarm. */
const SNATCHES = 0.5, COOLS = 3.5, HEATS = 25, FELL = 1, ALARM = 5;
/** Tiles the alarm is heard from while the treasure is carried. */
const HEARD = 14;
/** The share of its pace the hero has with the treasure, what each guest of its line gives back. */
const HEAVY = 0.62, HELP = 0.08;
/** The treasure that runs: tiles a second, seconds it runs and gets its breath, how much sooner it is out of breath with each run, tiles from which it sees one come, times it is to be caught. */
const RUNS = { pace: 5, long: 2.6, rest: 1.5, tires: 0.25, sees: 6, catches: 2 };
/** The share of the guests, at most so many, that must be at the square before they tell the password. */
const TELLS = { share: 1 / 3, most: 6 };

/** The colours of the slabs, and their names. */
export const SLABS: readonly { says: string; color: string }[] = [{ says: "rouge", color: "#ff5a4a" }, { says: "bleu", color: "#4aa8ff" }, { says: "jaune", color: "#ffd24a" }];
/** By age: the vault, its treasure, and the same one as it runs. */
const AGES: readonly [string, string, string][] = [
  ["le coffre de pierre", "la grosse pépite", "le lièvre d’or"], ["le coffre du village", "la coupe d’or", "l’oie d’or"], ["le coffre de bronze", "le masque d’or", "le chat d’or"],
  ["le coffre du seigneur", "la couronne", "le coq d’or"], ["le coffre à vapeur", "la roue d’or", "l’automate d’or"], ["le coffre-fort", "le lingot", "le robot d’or"], ["la capsule", "le cristal", "l’étoile filante"],
];

/** One lock: `share`: how far it is. */
export interface Lock { game: ActionId; done: boolean; share: number }
/** A thing that lies, is carried, or is not there yet. */
export interface Thing { at: Spot | null; held: boolean; since: number }
export interface Vault extends Spot {
  name: string;
  prize: string;
  locks: Lock[];
  open: boolean;
  /** The guard that has the key, the key, the lever an order pays with. */
  keeper: Keeper | null;
  key: Thing;
  lever: Thing;
  /** The slabs, in the order of the password; how many are done; whether the guests told it; how many of them must be there. */
  slabs: (Spot & { color: number })[];
  step: number;
  told: boolean;
  asks: number;
  /** The treasure; whether it runs; how often it was caught. */
  treasure: Thing;
  runs: boolean;
  caught: number;
  home: Spot & { says: string };
  done: boolean;
}
interface Running { field: Field | null; left: number; rest: number; went: number }
const running = new WeakMap<Vault, Running>(), alarm = new WeakMap<Vault, number>();

const d = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const thing = (): Thing => ({ at: null, held: false, since: 0 });

export function vaultOf(c: Contest, rng: () => number): Vault | null {
  const { plan, grand, parade, awake, watch } = c;
  if (!plan.vault) return null;
  const at = plan.vault, all = about(grand, at, 4), behind = (p: Spot) => p.x + p.y > at.x + at.y && Math.abs(p.x - at.x - p.y + at.y) < 1.6;
  const wide = all.filter((p) => d(p, at) > 1.9), seen = wide.filter((p) => !behind(p)), clear = seen.filter((p) => !hides(grand, p)), ring = clear.length > 2 ? clear : seen.length > 2 ? seen : wide;
  // (three slabs about it, none hidden by it, as far from each other as there is room)
  const slabs: Spot[] = ring.slice(0, 1);
  while (slabs.length < 3 && ring.length > slabs.length) slabs.push(ring.reduce((a, b) => Math.min(...slabs.map((s) => d(s, b))) - d(b, at) * 0.3 > Math.min(...slabs.map((s) => d(s, a))) - d(a, at) * 0.3 ? b : a));
  const colors = [0, 1, 2].map((color) => ({ color, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.color);
  const guards = watch.keepers.filter((k) => k.guard), walkers = guards.filter((k) => k.guard!.gait !== "fly"), from = walkers.length ? walkers : guards;
  const guests = [...parade.homes, ...parade.nooks].reduce((n, h) => n + h.folk, 0);
  const has: [ActionId, boolean][] = [["mission", from.length > 0], ["haul", c.night.orders.length > 0], ["feast", guests > 0 && slabs.length === 3], ["fire", true]];
  const [name, prize, beast] = AGES[grand.age - 1], runs = rng() < 0.5;
  return {
    x: at.x, y: at.y, name, prize: runs ? beast : prize, open: false, step: 0, told: false, runs, caught: 0, done: false,
    locks: has.filter(([game, can]) => awake[game] && can).map(([game]) => ({ game, done: false, share: 0 })),
    keeper: awake.mission ? from[Math.floor(rng() * from.length)] ?? null : null,
    key: thing(), lever: thing(), treasure: thing(), slabs: slabs.map((s, i) => ({ ...s, color: colors[i] })), asks: Math.min(TELLS.most, Math.ceil(guests * TELLS.share)),
    // (never next door)
    home: awake.feast && d(parade.square, at) > AWAY ? { ...parade.square, says: "à la fête" } : { ...grand.made.start, says: "à l’entrée" },
  };
}

/** How much slower one goes with the treasure: guests in the line help to carry it. */
export const burden = (c: Contest): number => !c.vault?.treasure.held ? 1 : Math.min(1, HEAVY + HELP * (c.awake.feast ? c.parade.line.length : 0));
/** The hot lock is in reach of the jet. */
export const cools = (c: Contest): boolean => {
  const lock = c.vault?.locks.find((l) => l.game === "fire");
  return !!lock && !lock.done && d(c.hero, c.vault!) < c.blaze.reach - 0.6;
};
/** A blow: all of the vault that is carried falls there; a treasure that runs is off again. */
export function letsGo(c: Contest): void {
  if (c.vault?.treasure.held && c.vault.runs) c.vault.caught = RUNS.catches - 1;
  for (const t of c.vault ? [c.vault.key, c.vault.lever, c.vault.treasure] : []) if (t.held) t.held = false, t.at = { x: c.hero.x, y: c.hero.y }, t.since = 0;
}

function unlocks(c: Contest, v: Vault, lock: Lock, at: Spot = v): void {
  lock.done = true, lock.share = 1, c.events.push("lock"), c.did(lock.game, "lock", at);
}
/** One picks it up by walking on it. */
function picks(c: Contest, t: Thing, dt: number): boolean {
  if (!t.at || (t.since += dt) < FELL || d(t.at, c.hero) > PICKS * c.scale) return false;
  t.at = null, t.held = true, c.events.push("prize");
  return true;
}
const TURNS: Partial<Record<ActionId, (c: Contest, v: Vault, lock: Lock, dt: number) => void>> = {
  /** The key is snatched from the guard that has it, as long as it is not after one. */
  mission(c, v, lock, dt) {
    const { keeper: k, key } = v;
    if (k) {
      const can = d(k, c.hero) < SNATCH * c.scale && k.mood !== "chase" && k.mood !== "rest";
      lock.share = can ? Math.min(0.5, lock.share + dt / SNATCHES / 2) : 0;
      if (lock.share >= 0.5) v.keeper = null, key.held = true, c.events.push("prize"), c.watch.say(k, "❗");
      return;
    }
    picks(c, key, dt);
    if (key.held && d(c.hero, v) < BY * c.scale) key.held = false, unlocks(c, v, lock);
  },
  /** The first order that is done is paid with a lever. */
  haul(c, v, lock, dt) {
    const { lever } = v, { orders } = c.night;
    if (!lever.at && !lever.held) {
      const one = orders.find((o) => o.stage === "done"), lost = orders.every((o) => o.stage === "gone");
      if (one || lost) lever.at = one ? about(c.grand, one.out.to[0], 3).find((p) => d(p, c.hero) > 1.2) ?? { x: c.hero.x, y: c.hero.y } : { x: orders[0].maker.door.x, y: orders[0].maker.door.y }, lock.share = 0.5, c.events.push("lever");
      return;
    }
    picks(c, lever, dt);
    if (lever.held && d(c.hero, v) < BY * c.scale) lever.held = false, unlocks(c, v, lock);
  },
  /** The guests at the square tell the password: three slabs, one after the other. */
  feast(c, v, lock) {
    const left = [...c.parade.homes, ...c.parade.nooks].reduce((n, h) => n + h.folk, 0) + [...c.night.later.values()].reduce((n, f) => n + f, 0) + c.parade.folk.filter((f) => f.state !== "dances").length;
    if (!v.told) {
      if (c.parade.guests < v.asks && left) return void (lock.share = c.parade.guests / v.asks / 2);
      v.told = true, lock.share = 0.5, c.events.push("told");
    }
    const on = v.slabs.findIndex((s) => d(s, c.hero) < STEPS * c.scale);
    if (on === v.step) v.step++, c.events.push("slab");
    // (the last one done may be stood on; any other one: all over again)
    else if (on >= 0 && on !== v.step - 1) v.step = 0;
    lock.share = 0.5 + v.step / 6;
    if (v.step === 3) unlocks(c, v, lock);
  },
  /** The lock is red hot: water cools it, and it is hot again when one leaves. */
  fire(c, v, lock, dt) {
    const wets = c.blaze.hero!.sprays && cools(c);
    lock.share = Math.max(0, Math.min(1, lock.share + (wets ? dt / COOLS : -dt / HEATS)));
    if (lock.share >= 1) unlocks(c, v, lock);
  },
};

/** It runs from one door to the next, and gets its breath: then it can be caught. */
function flees(c: Contest, v: Vault, dt: number): void {
  const at = v.treasure.at!, { grid } = c.grand.made, r = running.get(v) ?? running.set(v, { field: null, left: 0, rest: 0, went: 0 }).get(v)!;
  v.treasure.since += dt;
  if (d(at, c.hero) < PICKS * c.scale && v.treasure.since > FELL) {
    v.treasure.since = 0, r.field = null, r.rest = 0, c.events.push("prize");
    if (++v.caught >= RUNS.catches) return void (v.treasure.at = null, v.treasure.held = true);
  }
  if ((r.rest -= dt) > 0) return;
  if (!r.field) {
    if (d(at, c.hero) > RUNS.sees * c.scale) return;
    // (a door that is far from the hero, not on its side)
    const way = (p: Spot) => d(p, c.hero) - 0.6 * d(p, at) + 4 * Math.sign((p.x - at.x) * (at.x - c.hero.x) + (p.y - at.y) * (at.y - c.hero.y));
    const to = c.grand.blocks.map((b) => b.door).filter((p) => d(p, at) > 4).sort((a, b) => way(b) - way(a))[0];
    if (!to) return;
    r.field = fieldTo(grid, to.x, to.y), r.left = RUNS.long / (1 + RUNS.tires * r.went++);
  }
  const next = follow(grid, r.field, at.x, at.y);
  if (next) {
    const far = d(next, at) || 1, go = Math.min(far, RUNS.pace * c.scale * dt);
    v.treasure.at = { x: at.x + (next.x - at.x) / far * go, y: at.y + (next.y - at.y) / far * go };
  }
  if ((r.left -= dt) <= 0 || !next) r.field = null, r.rest = RUNS.rest * (1 + RUNS.tires * r.went);
}
function ends(c: Contest, v: Vault): void {
  v.done = true, v.treasure.at = null, v.treasure.held = false, c.did(gameOf(c), "vault", c.hero), c.events.push("brought");
}

export function keeps(c: Contest, dt: number): void {
  const v = c.vault;
  if (!v || v.done) return;
  // (it is a thing one cannot walk through)
  const near = d(v, c.hero), wide = 0.8 * c.scale;
  if (near < wide && near > 0.01) {
    const to = walk(c.grand.made.grid, c.hero, (c.hero.x - v.x) / near * (wide - near), (c.hero.y - v.y) / near * (wide - near), SLIM * c.scale);
    c.hero.x = to.x, c.hero.y = to.y;
  }
  for (const l of v.locks) if (!l.done) TURNS[l.game]!(c, v, l, dt);
  if (!v.open) {
    if (!v.locks.every((l) => l.done)) return;
    v.open = true, v.treasure.at = about(c.grand, v, 3).filter((p) => d(p, v) > 0.9).sort((a, b) => d(a, c.hero) - d(b, c.hero))[0] ?? { x: v.x, y: v.y }, c.events.push("open");
    // its last hot breath sets the nearest house alight
    if (c.awake.fire) {
      const { cells } = c.blaze, at = cells.reduce((b, o, i) => o.lot >= 0 && o.state === "whole" && !o.foam && (b < 0 || d(o, v) < d(cells[b], v)) ? i : b, -1);
      if (at >= 0) c.blaze.hearth(at);
    }
    return;
  }
  if (!v.runs) picks(c, v.treasure, dt);
  else if (v.treasure.at) flees(c, v, dt);
  if (!v.treasure.held) return;
  // the guards are after who has it
  const wait = (alarm.get(v) ?? 0) - dt;
  if (c.awake.mission && wait <= 0) for (const k of c.watch.keepers) if (k.guard && k.mood !== "chase" && k.mood !== "rest" && d(k, c.hero) < HEARD * c.scale) c.watch.wonder(k, c.hero), c.watch.say(k, "🚨");
  alarm.set(v, wait <= 0 ? ALARM : wait);
  if (d(c.hero, v.home) < HOME * c.scale) ends(c, v);
}

/** Whose colour it has. */
export const gameOf = (c: Contest): ActionId => (["mission", "haul", "feast", "fire"] as const).find((g) => c.awake[g])!;
/** What can be done for it now, in simple words, the nearest first. */
export function nextOf(c: Contest): (Spot & { says: string }) | null {
  const v = c.vault;
  if (!v || v.done) return null;
  const out: (Spot & { says: string })[] = [], to = (at: Spot, says: string) => out.push({ x: at.x, y: at.y, says });
  if (v.open) {
    if (v.treasure.held) to(v.home, `Porte ${v.prize} ${v.home.says}.`);
    else if (v.treasure.at) to(v.treasure.at, v.runs ? `Attrape ${v.prize} : ${v.caught}/${RUNS.catches}.` : `Prends ${v.prize}.`);
    return out[0] ?? null;
  }
  const open = new Set(v.locks.filter((l) => !l.done).map((l) => l.game));
  if (open.has("mission")) v.keeper ? to(v.keeper, "Vole la clé du garde sans te faire voir.") : v.key.held ? to(v, "Porte la clé au coffre.") : v.key.at && to(v.key.at, "Ramasse la clé.");
  if (open.has("haul")) v.lever.held ? to(v, "Porte le levier au coffre.") : v.lever.at && to(v.lever.at, "Prends le levier.");
  if (open.has("feast") && v.told) to(v.slabs[v.step], `Marche sur : ${v.slabs.map((s) => SLABS[s.color].says).join(", ")}.`);
  if (open.has("fire")) {
    const { water } = c.blaze.hero!, wells = c.blaze.wells;
    if (water > 0.05 || !wells.length) to(v, "Refroidis le verrou brûlant.");
    else to(wells.reduce((a, b) => d(b, c.hero) < d(a, c.hero) ? b : a), "Remplis ton eau pour le coffre.");
  }
  return out.sort((a, b) => d(a, c.hero) - d(b, c.hero))[0] ?? null;
}
/** Before the night. */
export const saysOf = (v: Vault): string => `Ouvre ${v.name}, puis ramène ${v.prize} ${v.home.says}.`;
/** What each lock asks, for the card before the night. */
export const LOCK_SAYS: Partial<Record<ActionId, string>> = { mission: "la clé d’un garde", haul: "le levier d’une commande", feast: "le mot de passe des invités", fire: "de l’eau sur le verrou" };
