/**
 * What stands where, kept from one step to the next: the belts and the arms ask it at every step, and it
 * changes only when a building is placed, moved, finished, switched off or taken away.
 *
 *   layoutSig(s)        a number that changes with any of that
 *   remember(key, ...)  a value worked out once for `key`, again only when the number changed
 */
import { isOff } from "../conf.ts";
import type { GameState } from "../types.ts";

export function layoutSig(s: GameState): number {
  let h = s.placed.length;
  for (const p of s.placed) {
    let n = 0;
    for (let i = 0; i < p.build.length; i++) n = (n * 31 + p.build.charCodeAt(i)) | 0;
    for (const v of [p.id, p.x, p.y, p.r, p.built ? 1 : 0, isOff(p) ? 1 : 0]) n = (n * 31 + v) | 0;
    h = (Math.imul(h, 1000003) ^ n) | 0;
  }
  return h;
}

const KEPT = new WeakMap<object, { sig: number; value: unknown }>();

/** `key` is something replaced when it changes (the tiles of a line, the list of the rules). */
export function remember<T>(key: object, sig: number, work: () => T): T {
  const had = KEPT.get(key);
  if (had && had.sig === sig) return had.value as T;
  const value = work();
  KEPT.set(key, { sig, value });
  return value;
}
