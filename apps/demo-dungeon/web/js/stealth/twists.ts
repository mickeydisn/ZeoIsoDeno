/**
 * The twist of a mission: one rule of its own, besides its guards. The watch reads it as a value, so that any map may be
 * given any of them, or none. What works against the player is seen coming. Nothing here knows the layout. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Spot } from "../beasts/arena.ts";
import { tileAt } from "../beasts/field.ts";
import { open } from "../walk.ts";
import { between, far } from "./keepers.ts";
import type { Keeper, Watch } from "./watch.ts";

export type TwistId = "reeds" | "wind" | "blasts" | "salt" | "storm" | "sparks" | "radar" | "alarm";
export interface Twist {
  id: TwistId;
  short: string;
  says: string;
}

/** Of what comes now and then: seconds from one to the next, of warning, it lasts. */
export const EVERY = {
  wind: { every: 9, warns: 1.2, lasts: 3 },
  blasts: { every: 11, warns: 1.2, lasts: 4 },
  storm: { every: 13, warns: 1.2, lasts: 5 },
  sparks: { every: 8, warns: 1.2, lasts: 3 },
  radar: { every: 10, warns: 1.2, lasts: 2.4 },
};
/** The wind carries the scent so many tiles, so far to each side (radians). */
export const WIND = { reach: 5.5, open: 0.55 };
/** The share of their sight left in the sand. */
export const SAND = 0.55;
/** Tiles about the sparks that are lit. */
export const SPARKS = 2.2;
/** The wave of the radar: from so many tiles of the player, tiles a second; who hears of it, tiles about the player. */
export const RADAR = { from: 6, speed: 6, calls: 7 };
/** A thing taken rings so many seconds later, and so many of the nearest come. */
export const ALARM = { after: 1.5, come: 2 };
/** Patches of reeds or salt: one for so many tiles of the place, tiles about its middle, and none so near the gate. */
export const PATCH = { one: 45, reach: 1.6, gate: 3 };

/** What a twist remembers. */
export interface Twisting {
  /** The tiles of the reeds, or of the salt. */
  patches: Set<number>;
  /** Seconds since the last one began; seconds of warning left, then seconds it still goes on. */
  clock: number;
  warns: number;
  left: number;
  /** Where: the sparks, the radar, the thing that rings. The way of the wind, radians. */
  at: Spot;
  way: number;
  /** Who already smelt this gust; how many things were taken. */
  told: Set<Keeper>;
  taken: number;
  rng: () => number;
}
export function twisting(seed: number, patches: Set<number> = new Set()): Twisting {
  return { patches, clock: 3, warns: 0, left: 0, at: { x: 0, y: 0 }, way: 0, told: new Set(), taken: 0, rng: subRng(seed, "twist") };
}
/** Reeds and salt lie where the seed throws them, over the open ground of the place. */
export function patchesOf(w: Watch, seed: number, inside: readonly number[]): Set<number> {
  const out = new Set<number>(), { grid } = w;
  if (w.twist !== "reeds" && w.twist !== "salt") return out;
  const rng = subRng(seed, `patches ${w.twist}`), free = inside.filter((i) => !grid.solid[i]);
  for (let k = Math.ceil(free.length / PATCH.one); k > 0 && free.length; k--) {
    const i = free[Math.floor(rng() * free.length)], x = grid.x + i % grid.w + 0.5, y = grid.y + Math.floor(i / grid.w) + 0.5;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const at = { x: x + dx, y: y + dy };
      if (Math.hypot(dx, dy) <= PATCH.reach && open(grid, at.x, at.y) && far(at, w.way) > PATCH.gate) out.add(tileAt(grid, at.x, at.y));
    }
  }
  return out;
}

const inPatch = (w: Watch, p: Spot) => w.twisting.patches.has(tileAt(w.grid, p.x, p.y));
/** It goes on just now: warned, and not yet over. */
export const active = (w: Watch): boolean => w.twisting.warns <= 0 && w.twisting.left > 0;

/** Crouched in the reeds: no eye finds it. */
export const hidden = (w: Watch, sees: boolean): boolean => sees && w.twist === "reeds" && !!w.hero?.sneaks && inPatch(w, w.hero);
/** The blasts of the mine cover all that is heard or felt. */
export const deaf = (w: Watch, sees: boolean): boolean => !sees && w.twist === "blasts" && active(w);
/** The share of its sight a guard has. */
export const sight = (w: Watch, sees: boolean): number => sees && w.twist === "storm" && active(w) ? SAND : 1;
/** Lit by the sparks. */
export const sparked = (w: Watch, p: Spot): boolean => w.twist === "sparks" && active(w) && far(p, w.twisting.at) < SPARKS;
/** Salt cracks, even under one who is crouched. */
export const cracks = (w: Watch, p: Spot): boolean => w.twist === "salt" && inPatch(w, p);

/** All that are calm show it. */
function all(w: Watch, emoji: string): void {
  for (const k of w.keepers) if (k.mood === "calm") w.say(k, emoji, EVERY.wind.warns);
}
const free = (k: Keeper) => !!k.guard && k.mood !== "chase" && k.mood !== "rest";

/** A thing taken rings a little later, where it lay. */
function alarm(w: Watch, dt: number): void {
  const t = w.twisting, got = w.loot.filter((l) => l.got >= 1);
  if (got.length > t.taken) {
    // (the one taken last: the nearest to the player)
    const l = got.reduce((a, b) => far(b, w.hero!) < far(a, w.hero!) ? b : a);
    t.taken = got.length, t.at = { x: l.x, y: l.y }, t.warns = ALARM.after;
    return;
  }
  if (t.warns <= 0 || (t.warns -= dt) > 0) return;
  for (const k of w.keepers.filter(free).sort((a, b) => far(a, t.at) - far(b, t.at)).slice(0, ALARM.come)) w.wonder(k, t.at), w.say(k, "🚨");
}

/** One step of the twist, while the player is there. */
export function twist(w: Watch, dt: number): void {
  const id = w.twist, t = w.twisting, hero = w.hero!;
  if (!id || id === "reeds" || id === "salt") return;
  if (id === "alarm") return alarm(w, dt);
  const { every, warns, lasts } = EVERY[id];
  t.clock += dt;
  if (t.warns > 0) t.warns -= dt;
  else if (t.left > 0) t.left -= dt;
  if (t.clock >= every) {
    t.clock = 0, t.warns = warns, t.left = lasts, t.told.clear();
    const a = t.rng() * 6.283;
    t.way = Math.floor(t.rng() * 4) * Math.PI / 2;
    t.at = id === "radar" ? { x: hero.x + Math.cos(a) * RADAR.from, y: hero.y + Math.sin(a) * RADAR.from } : { x: hero.x + Math.cos(a), y: hero.y + Math.sin(a) };
    all(w, { wind: "🍃", blasts: "💥", storm: "🌪️", sparks: "✨", radar: "📡" }[id]);
  }
  if (!active(w)) return;
  if (id === "wind") {
    for (const k of w.keepers.filter(free)) {
      if (t.told.has(k) || far(k, hero) > WIND.reach * w.scale || Math.abs(between(Math.atan2(k.y - hero.y, k.x - hero.x), t.way)) > WIND.open) continue;
      t.told.add(k), w.wonder(k, hero), w.say(k, "👃");
    }
  } else if (id === "radar") {
    const r = (lasts - t.left) * RADAR.speed, d = far(hero, t.at);
    // the wave is on the player: only one who moves shows
    if (d <= r && d > r - RADAR.speed * dt && hero.moves) for (const k of w.keepers.filter(free)) if (far(k, hero) < RADAR.calls * w.scale) w.wonder(k, hero);
  }
}
