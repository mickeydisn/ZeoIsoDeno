/** The minimap: the colours of a square around the player, one value per cell (pure). */
import type { Minimap } from "../../core/types.ts";

/** A cell the map has not loaded. */
export const UNKNOWN_CELL = -1;
export const BUILDING_COLOUR = 0x9a6a45;

export type MiniTile = { color: number[]; building?: unknown; entities?: unknown[] } | null | undefined;

export type { Minimap };

export function sampleMinimap(at: (x: number, y: number) => MiniTile, x: number, y: number, radius: number, step: number): Minimap {
  const size = radius * 2 + 1;
  const cells: number[] = [];
  const citizens: number[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const tile = at(x + (col - radius) * step, y + (radius - row) * step);
      if (!tile) {
        cells.push(UNKNOWN_CELL);
        continue;
      }
      if (tile.entities?.length) citizens.push(cells.length);
      const [r, g, b] = tile.color;
      cells.push(tile.building ? BUILDING_COLOUR : (r << 16) | (g << 8) | b);
    }
  }
  return { size, step, x, y, cells, citizens };
}
