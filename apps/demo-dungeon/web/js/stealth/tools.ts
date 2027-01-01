/**
 * What the one button of a mission throws: one tool for each trading place, in place of the pebble, and what each does
 * where it lands. A rest is always longer than what the tool leaves, so there is one at a time. Pure.
 */
import type { Spot } from "../beasts/arena.ts";
import { open } from "../walk.ts";
import { between, far } from "./keepers.ts";
import type { Keeper, Watch } from "./watch.ts";

export type ToolId = "pebble" | "honey" | "cracker" | "net" | "sand" | "smoke" | "jammer" | "decoy";
export interface Tool {
  id: ToolId;
  name: string;
  says: string;
  /** Seconds until the next one. */
  rest: number;
  sign: string;
  /** Tiles about where it lands that it works on. */
  radius: number;
  /** Seconds what it does goes on; the wave of a noise only shows so long. */
  lasts: number;
}
/** Tiles a second the double runs. */
const DOUBLE = 2;

/** What goes on where one landed. */
export interface Spell extends Spot {
  left: number;
  /** The way it was thrown: the double runs on that way. */
  way: number;
}

const free = (k: Keeper) => k.mood !== "chase" && k.mood !== "rest";
const near = (w: Watch, at: Spot, r: number) => w.keepers.filter((k) => far(k, at) < r);

/** It touches the ground. */
export function land(w: Watch, at: Spot, way: number): void {
  const { id, radius, lasts } = w.tool;
  if (id !== "pebble" && id !== "cracker") w.spell = { x: at.x, y: at.y, left: lasts, way };
  if (id === "pebble" || id === "cracker") w.hear(at, radius);
  else if (id === "honey") {
    for (const k of near(w, at, radius).filter((k) => k.guard && free(k))) w.wonder(k, at), k.eats = lasts;
  } else if (id === "net") {
    const k = near(w, at, radius).filter((k) => k.guard).sort((a, b) => far(a, at) - far(b, at))[0];
    if (k) w.set(k, "calm"), k.heat = 0, k.held = lasts, w.say(k, "🕸️", lasts);
  } else if (id === "sand") {
    for (const k of near(w, at, radius).filter((k) => k.sense.sees)) k.blind = lasts, w.say(k, "😵", lasts);
  } else if (id === "jammer") {
    for (const k of near(w, at, radius).filter((k) => !k.guard || k.guard.sense === "beam")) k.blind = lasts, w.say(k, "📴", lasts);
  }
}
/** One step of what goes on. */
export function lasting(w: Watch, dt: number): void {
  const s = w.spell;
  if (!s) return;
  if ((s.left -= dt) <= 0) return void (w.spell = null);
  if (w.tool.id !== "decoy") return;
  const x = s.x + Math.cos(s.way) * DOUBLE * w.scale * dt, y = s.y + Math.sin(s.way) * DOUBLE * w.scale * dt;
  if (open(w.grid, x, y)) s.x = x, s.y = y;
  for (const k of near(w, s, w.tool.radius).filter(free)) w.wonder(k, s);
}
/** Tiles a ray from there goes before the smoke; all of it, if it misses. */
export function smoked(w: Watch, from: Spot, angle: number): number {
  const s = w.spell;
  if (!s || w.tool.id !== "smoke") return Infinity;
  const r = w.tool.radius, d = far(from, s);
  if (d < r) return 0;
  const off = between(angle, Math.atan2(s.y - from.y, s.x - from.x)), side = d * Math.sin(off);
  return Math.cos(off) > 0 && Math.abs(side) < r ? d * Math.cos(off) - Math.sqrt(r * r - side * side) : Infinity;
}
