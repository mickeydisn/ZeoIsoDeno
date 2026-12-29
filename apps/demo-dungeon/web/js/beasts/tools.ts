/** What the moves (moves.ts) and the minds (minds.ts) of the beasts share: animations, steps along the field, places. */
import type { Arena, Beast, Shape, Spot } from "./arena.ts";
import { follow, middle, straight, tileAt, wayLeft } from "./field.ts";
import { stands } from "../walk.ts";

/** Frames of an animation a second, when it goes round. */
const PACE: Record<string, number> = { Idle: 2, Walk: 6, Run: 9, Dizzy: 5, Angry: 9, Tired: 4 };

export const circle = (r: number): Shape => (x, y) => x * x + y * y <= r * r;
export function state(b: Beast, name: string): void {
  b.state = name, b.clock = 0, b.lift = 0, b.step = 0, b.firm = false;
}
/** Open to blows for so many seconds: it takes half as much again. */
export function daze(b: Beast, seconds: number): void {
  state(b, "stunned"), b.daze = seconds;
}
export function loop(b: Pick<Beast, "pose">, name: string, dt: number, fast = 1): void {
  if (b.pose.name !== name) b.pose = { name, at: 0 };
  b.pose.at = (b.pose.at + (PACE[name] ?? 5) * fast * dt) % 4;
}
/** An attack: drawn back over `wind` seconds, a quick blow, then held. */
export function blow(b: Beast, wind: number): void {
  const t = b.clock, k = Math.min(1, t / wind), after = t - wind;
  b.pose = { name: b.anim, at: after < 0 ? k * (2 - k) : Math.min(3, after < 0.12 ? 1 + after / 0.12 : 2 + (after - 0.12) * 1.6) };
}
/** Whether this moment of its clock was just passed. */
export const passes = (b: Beast, at: number, dt: number) => b.clock >= at && b.clock - dt < at;

/** Down the field to the player, the last tiles straight; false: it could not move. */
export function chase(b: Beast, w: Arena, speed: number, dt: number): boolean {
  const { prey, toPrey, grid } = w;
  if (!prey || !toPrey) return false;
  const next = b.near < 6 && straight(grid, b, prey, b.half).whole ? prey : follow(grid, toPrey, b.x, b.y);
  return !!next && w.go(b, next, speed, dt) > 0.05;
}
/** Up the field, away from the player. */
export function flee(b: Beast, w: Arena, speed: number, dt: number): boolean {
  const next = w.toPrey && follow(w.grid, w.toPrey, b.x, b.y, true);
  return !!next && w.go(b, next, speed, dt) > 0.05;
}
/** Where the player will be in `t` seconds, if it goes on. */
export const ahead = (w: Arena, t: number): Spot => ({ x: w.prey!.x + w.prey!.vx * t, y: w.prey!.y + w.prey!.vy * t });
export const angleTo = (a: Spot, b: Spot) => Math.atan2(b.y - a.y, b.x - a.x);

/** The open tile nearest to a place, on the way of the player. */
export function landing(w: Arena, at: Spot, half: number): Spot | null {
  const { grid, toPrey } = w;
  if (!toPrey) return null;
  let best: Spot | null = null, far = Infinity;
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
    const i = tileAt(grid, at.x + dx, at.y + dy);
    if (i < 0 || wayLeft(grid, toPrey, at.x + dx, at.y + dy) === Infinity) continue;
    const c = middle(grid, i), d = Math.hypot(c.x - at.x, c.y - at.y);
    if (d < far && stands(grid, c, c.x, c.y, half)) best = c, far = d;
  }
  return best;
}

