/** Where a moving sprite is at a given time: the same sum in the worker (drawing) and in the page (mouse, cards). */
import type { SceneDir, SceneSprite } from "./scene.ts";

/** A sprite with the time it was received, or its move began, ms (the clock of whoever keeps it). */
export interface Moving {
  s: SceneSprite;
  since: number;
}

/** A move said to have begun longer ago than this (ms) is counted from now: the clocks do not agree. */
const ASTRAY = 1000;

/** From when a sprite received `now` is counted. */
export function sinceOf(s: SceneSprite, now: number): number {
  const at = s.move?.at === undefined ? now : s.move.at - performance.timeOrigin;
  return Math.abs(at - now) > ASTRAY ? now : at;
}

interface Seen {
  x: number;
  y: number;
  lift: number;
  dir: SceneDir;
}

function seenAt({ s, since }: Moving, now: number): Seen {
  let x = s.x, y = s.y, lift = s.lift ?? 0, { dir } = s, left = now - since;
  for (let leg = s.move, i = 0; leg; leg = s.move!.then?.[i++]) {
    const k = leg.ms > 0 ? Math.min(1, Math.max(0, left / leg.ms)) : 1;
    dir = leg.dir ?? dir;
    x += (leg.x - x) * k, y += (leg.y - y) * k, lift += ((leg.lift ?? lift) - lift) * k;
    if (k < 1) break;
    left -= leg.ms;
  }
  return { x, y, lift, dir };
}

export function placeAt(m: Moving, now: number): { x: number; y: number } {
  if (!m.s.move) return m.s;
  const { x, y } = seenAt(m, now);
  return { x, y };
}
export const liftAt = (m: Moving, now: number): number => m.s.move ? seenAt(m, now).lift : m.s.lift ?? 0;
/** Where it looks: it turns at the bends of its way. */
export const dirAt = (m: Moving, now: number): SceneDir => m.s.move?.then ? seenAt(m, now).dir : m.s.dir;
export function isMoving({ s, since }: Moving, now: number): boolean {
  if (!s.move) return false;
  let ms = s.move.ms;
  for (const leg of s.move.then ?? []) ms += leg.ms;
  return now - since < ms;
}
