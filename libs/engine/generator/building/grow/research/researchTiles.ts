/** Tiles and places, as the layout of the research buildings counts them (research.ts). Pure. */
export { around, key, nine, SIDES, spot } from "../../../../game/roads/tileKeys.ts";
export interface Spot {
  x: number;
  y: number;
}
export type Placed = Spot & { name: string; turn: number };

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const hash = (...n: number[]) => (n.reduce((h, v) => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 13), 0x2545f491) >>> 0) / 0x100000000;

/** How a tile of paving goes on, by its open sides at turn 0 (N, E, S, W): its edge is ragged where the grass begins. */
export const GROUND_SHAPES: Readonly<Record<string, number[]>> = { In: [0, 1, 2, 3], Wall: [0, 1, 3], Corner: [0, 1], Line: [0, 2], End: [0], Single: [] };
export function groundShape(open: readonly number[]): { shape: string; turn: number } {
  for (const [shape, sides] of Object.entries(GROUND_SHAPES)) {
    if (sides.length !== open.length) continue;
    const turn = [0, 1, 2, 3].find((q) => sides.every((s) => open.includes((s + q) % 4)));
    if (turn !== undefined) return { shape, turn };
  }
  return { shape: "Single", turn: 0 };
}
