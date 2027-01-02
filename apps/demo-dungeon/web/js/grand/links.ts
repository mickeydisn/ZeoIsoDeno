/** What makes it one game rather than five (ARENAS.md 4, « Links »): one small rule each. The 9th is in night.ts; the 5th (a dark lamp) is left out, not seen enough. Pure. */
import type { Beast } from "../beasts/arena.ts";
import { there } from "../beasts/arenaTypes.ts";
import { JET, WET } from "../fire/blazeRules.ts";
import type { Contest } from "./contest.ts";
import type { Spot } from "./ground.ts";
import { noise } from "./night.ts";
import { letsGo } from "./vault.ts";

/** The monsters of fire. */
export const FIERY: ReadonlySet<string> = new Set(["Cinder Hound", "Slag Golem", "Kiln Imp", "Forge Colossus"]);
/** Tiles: a monster stands in a fire, sets a house alight, meets a guard; the line scares; a big one cuts it; guests reach with their buckets. */
const IN = 0.8, SPARK = 3, MEETS = 1.4, SCARES = 2.2, CUTS = 0.8, BUCKETS = 9, SMOKE = 2.5;
/** Life a second: water on one that burns, a fight with a guard. Seconds one burns. */
const DOUSES = 25, FIGHTS = 8, BURNS = 6;
/** The chance a monster that falls near a house sets it alight. */
const CATCHES = 0.3;
/** Tiles one of fire sets alight what it goes by, and seconds until it may again. */
const PASSES = 1.3, AGAIN = 12;

const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const burning = (c: Contest, b: Beast): boolean => FIERY.has(b.kind.species) || (c.alight.get(b.id) ?? 0) > c.time;
/** It loses life over time, down to its end. */
function drains(c: Contest, b: Beast, harm: number): void {
  if (b.life > harm) b.life -= harm;
  else c.arena.wound(b, b.life * 2);
}

/** 1: water puts out monsters that burn, and slows the others. */
export function water(c: Contest, dt: number): void {
  const { hero } = c.blaze;
  if (!c.awake.fire || !c.awake.dungeon || !hero?.sprays) return;
  for (const b of c.arena.beasts) {
    const off = Math.atan2(b.y - hero.y, b.x - hero.x) - hero.look;
    if (!there(b) || d(b, hero) > c.blaze.reach || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > JET.open + 0.15) continue;
    if (burning(c, b)) c.alight.delete(b.id), drains(c, b, DOUSES * dt);
    else b.slow = Math.max(b.slow, 1);
    c.links.add(1);
  }
}

/** 2: a monster that falls near a house may set it alight, one of fire always does. */
export function falls(c: Contest): void {
  for (const b of c.arena.beasts) {
    const had = c.up.has(b.id);
    if (b.life > 0 && b.state !== "away") {
      c.up.add(b.id);
      if (c.awake.fire && FIERY.has(b.kind.species) && b.state !== "rest" && (c.sparked.get(b.id) ?? 0) < c.time) {
        const i = c.blaze.cells.findIndex((o) => o.lot >= 0 && o.state === "whole" && !o.foam && !o.wet && d(o, b) < PASSES * c.scale);
        if (i >= 0) c.sparked.set(b.id, c.time + AGAIN), c.blaze.hearth(i), c.links.add(2);
      }
      if (c.awake.fire && c.blaze.cells.some((o) => o.state === "fire" && d(o, b) < IN * c.scale)) c.alight.set(b.id, c.time + BURNS);
    } else if (had) {
      c.up.delete(b.id);
      let near = -1;
      c.blaze.cells.forEach((o, i) => {
        if (o.lot >= 0 && o.state === "whole" && !o.foam && d(o, b) < SPARK && (near < 0 || d(o, b) < d(c.blaze.cells[near], b))) near = i;
      });
      if (near >= 0 && !b.wave && (burning(c, b) || c.rng() < CATCHES)) c.blaze.cells[near].wet = 0, c.blaze.hearth(near), c.links.add(2);
    }
  }
}

/** 3: guards and monsters see each other: led to one another, they fight. */
export function fight(c: Contest, dt: number): void {
  if (!c.awake.mission || !c.awake.dungeon) return;
  for (const k of c.watch.keepers) {
    if (!k.guard) continue;
    for (const b of c.arena.beasts) {
      const far = d(k, b);
      if (!there(b) || far > 4 * c.scale) continue;
      if (far > MEETS * c.scale) {
        if (k.mood === "calm") c.watch.wonder(k, b);
        continue;
      }
      if (k.mood !== "rest") c.watch.say(k, "⚔️", 1.2);
      c.watch.set(k, "rest"), k.clock = 0, k.look = Math.atan2(b.y - k.y, b.x - k.x), b.cool = Math.max(b.cool, 0.6);
      drains(c, b, FIGHTS * dt), c.links.add(3);
    }
  }
}

/** 4: guests in the line scare small monsters away, but a big one cuts the line. */
export function line(c: Contest, dt: number): void {
  const { parade } = c;
  if (!c.awake.feast || !c.awake.dungeon || !parade.line.length) return;
  for (const b of c.arena.beasts) {
    if (!there(b)) continue;
    if (b.role === "hunter") {
      const f = parade.line.length >= 3 ? parade.line.find((f) => d(f, b) < SCARES * c.scale) : undefined;
      if (!f) continue;
      const far = d(f, b) || 1;
      c.arena.go(b, { x: b.x + (b.x - f.x) / far * 3, y: b.y + (b.y - f.y) / far * 3 }, 6, dt);
      b.cool = Math.max(b.cool, 1), c.links.add(4);
    } else if (b.role !== "caster") {
      const i = parade.line.findIndex((f) => f.since > 0.5 && d(f, b) < CUTS * c.scale);
      if (i < 0) continue;
      parade.cut(i, "grump"), parade.news.big = "Le monstre coupe la file !", c.links.add(4);
    }
  }
}

/** 6: smoke hides the hero from the guards. */
export function smoke(c: Contest): void {
  c.watch.veiled = c.awake.fire && c.blaze.cells.some((o) => o.state === "fire" && d(o, c.hero) < SMOKE);
  if (c.watch.veiled && c.awake.mission && c.watch.keepers.some((k) => d(k, c.hero) < c.watch.reach(k))) c.links.add(6);
}

/** 7: parcels in the arms are dropped by a blow, not lost. */
export function drop(c: Contest): void {
  letsGo(c);
  if (!c.haul.hero?.arms.length) return;
  c.haul.spill(c.hero), c.links.add(7);
}

/** 8: guests brought to the square throw buckets: fires near it go out by themselves. */
export function buckets(c: Contest, dt: number): void {
  const { parade, blaze } = c;
  if (!c.awake.fire || !parade.guests) return;
  const force = 0.04 * Math.min(12, parade.guests) * dt;
  for (const o of blaze.cells) {
    if (o.state !== "fire" || d(o, parade.square) > BUCKETS) continue;
    if ((o.fire -= force + dt / 5) <= 0) blaze.quench(o), o.wet = WET, o.coals = 0, c.links.add(8);
  }
}

// what happens leads to what comes

/** A woken house draws monsters. */
export function wakes(c: Contest, at: Spot): void {
  if (c.awake.dungeon) noise(c, at);
}
/** A thing taken puts the guards on the alert. */
export function alert(c: Contest, at: Spot): void {
  const near = c.watch.keepers.filter((k) => k.guard && k.mood !== "chase").sort((a, b) => d(a, at) - d(b, at));
  for (const k of near.slice(0, 2)) c.watch.wonder(k, at), c.watch.say(k, "🚨");
}
