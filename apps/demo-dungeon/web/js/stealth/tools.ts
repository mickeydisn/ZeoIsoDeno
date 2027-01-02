/**
 * What the one button of a mission throws: one tool for each trading place, in place of the pebble, and what each does
 * where it lands. A rest is always longer than what the tool leaves, so there is one at a time. Pure.
 */
import type { Spot } from "../beasts/arena.ts";
import { open } from "../walk.ts";
import { middle, tileAt } from "../beasts/field.ts";
import { between, far } from "./keepers.ts";
import type { Keeper, Watch } from "./watch.ts";

export type ToolId = "pebble" | "net" | "smoke" | "jammer" | "decoy" | "grapnel" | "pepper" | "wall";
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
  if (id === "grapnel") {
    // (onto the middle of the tile, so that one is not left in a wall)
    const to = middle(w.grid, tileAt(w.grid, at.x, at.y));
    w.spell = { x: to.x, y: to.y, left: lasts, way };
    return;
  }
  if (id === "wall") wall(w, at, radius);
  if (id !== "pebble") w.spell = { x: at.x, y: at.y, left: lasts, way };
  if (id === "pebble") w.hear(at, radius);
  else if (id === "net") {
    const k = near(w, at, radius).filter((k) => k.guard).sort((a, b) => far(a, at) - far(b, at))[0];
    if (k) w.set(k, "calm"), k.heat = 0, k.held = lasts, w.say(k, "🕸️", lasts);
  } else if (id === "jammer") {
    for (const k of near(w, at, radius).filter((k) => !k.guard || k.guard.sense === "beam")) k.blind = lasts, w.say(k, "📴", lasts);
  }
}
/** The open tiles about there stop all that walks and looks, save where somebody or something is. */
function wall(w: Watch, at: Spot, radius: number): void {
  w.wall(false);
  const c = middle(w.grid, tileAt(w.grid, at.x, at.y)), who: Spot[] = [...w.keepers, ...w.loot, w.way, ...w.hero ? [w.hero] : []];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const p = { x: c.x + dx, y: c.y + dy };
    if (Math.hypot(dx, dy) > radius || !open(w.grid, p.x, p.y) || who.some((o) => far(o, p) < 0.8)) continue;
    w.walled.push(tileAt(w.grid, p.x, p.y));
  }
  w.wall(true);
}
/** Out of the cloud: as far the other way as one may go, and nothing else in mind. */
function flees(w: Watch, k: Keeper, s: Spot): void {
  const a = k.x === s.x && k.y === s.y ? k.look + Math.PI : Math.atan2(k.y - s.y, k.x - s.x);
  let spot: Spot = k;
  for (const turn of [0, 0.8, -0.8, 1.6, -1.6]) {
    for (let d = w.tool.radius + 2.5; d > 1; d -= 0.5) {
      const p = { x: s.x + Math.cos(a + turn) * d, y: s.y + Math.sin(a + turn) * d };
      if (open(w.grid, p.x, p.y) && w.reached(p)) { spot = p; break; }
    }
    if (spot !== k) break;
  }
  if (k.mood !== "curious") w.say(k, "🤧");
  w.set(k, "curious"), k.spot = { x: spot.x, y: spot.y }, k.heat = 0, k.asleep = false, k.stuck = 0, k.clock = Math.max(0.5, Math.min(k.clock, 1));
}
/** One step of what goes on. */
export function lasting(w: Watch, dt: number): void {
  const s = w.spell;
  if (!s) return;
  const { id, radius } = w.tool;
  // (the line pulls the player in)
  if (id === "grapnel" && w.hero) {
    const share = Math.min(1, dt / s.left);
    w.hero.x += (s.x - w.hero.x) * share, w.hero.y += (s.y - w.hero.y) * share;
  }
  if ((s.left -= dt) <= 0) {
    if (id === "wall") w.wall(false);
    return void (w.spell = null);
  }
  if (id === "pepper") for (const k of near(w, s, radius)) if (k.guard && k.mood !== "rest" && k.held <= 0) flees(w, k, s);
  if (id !== "decoy") return;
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
