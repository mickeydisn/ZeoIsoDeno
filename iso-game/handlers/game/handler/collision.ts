/** The player does not walk through buildings and citizens. */
import { spriteTileAxis } from "@iso-game/handlers/game/handler/playerClimb.ts";

/** Is the world tile closed to the player? */
export type SolidAt = (x: number, y: number) => boolean;

export type SolidTile = { building?: unknown; entities?: unknown[] } | null | undefined;

/** Roads and paths are building marks too: they stay open. */
const OPEN_MARKS = /path|road|floor|ground/i;

export function isSolidTile(tile: SolidTile): boolean {
  if (!tile) return false;
  if (tile.entities?.length) return true;
  const mark = tile.building as { toJsonInfo?: () => { isFaceConfiguredType?: string } } | undefined;
  return !!mark && !OPEN_MARKS.test(mark.toJsonInfo?.().isFaceConfiguredType ?? "");
}

/**
 * Where a move from (xf, yf) to (toXf, toYf) really goes: the asked position, a slide along one axis when the
 * asked tile is closed, or null. A player already on a closed tile can always walk out.
 */
export function collide(
  from: { xf: number; yf: number },
  toXf: number,
  toYf: number,
  mod: number,
  solid: SolidAt,
): { xf: number; yf: number } | null {
  const tile = (x: number, y: number) => [spriteTileAxis(x, mod), spriteTileAxis(y, mod)] as const;
  const [fx, fy] = tile(from.xf, from.yf);
  if (solid(fx, fy)) return { xf: toXf, yf: toYf };
  for (const [xf, yf] of [[toXf, toYf], [toXf, from.yf], [from.xf, toYf]]) {
    if (xf === from.xf && yf === from.yf) continue;
    const [x, y] = tile(xf, yf);
    if ((x === fx && y === fy) || !solid(x, y)) return { xf, yf };
  }
  return null;
}
