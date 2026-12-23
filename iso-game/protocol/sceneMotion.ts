/** Where a moving sprite is at a given time: the same sum in the worker (drawing) and in the page (mouse, cards). */
import type { SceneSprite } from "./scene.ts";

/** A sprite with the time it was received, ms (the clock of whoever keeps it). */
export interface Moving {
  s: SceneSprite;
  since: number;
}

export function placeAt(m: Moving, now: number): { x: number; y: number } {
  const to = m.s.move;
  if (!to) return m.s;
  const k = to.ms > 0 ? Math.min(1, Math.max(0, (now - m.since) / to.ms)) : 1;
  return { x: m.s.x + (to.x - m.s.x) * k, y: m.s.y + (to.y - m.s.y) * k };
}
export function liftAt(m: Moving, now: number): number {
  const to = m.s.move, lift = m.s.lift ?? 0;
  if (to?.lift === undefined) return lift;
  const k = to.ms > 0 ? Math.min(1, Math.max(0, (now - m.since) / to.ms)) : 1;
  return lift + (to.lift - lift) * k;
}
export const isMoving = (m: Moving, now: number): boolean => !!m.s.move && now - m.since < m.s.move.ms;
