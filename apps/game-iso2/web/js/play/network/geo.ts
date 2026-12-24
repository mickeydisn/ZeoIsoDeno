/** Sides, headings and heights shared by what the network draws. Pure. */
import { JOIN, type SceneDir } from "../../../../../../iso-game/protocol/scene.ts";
import { tileKey } from "../../../../../../libs/engine/game/graph.ts";

/** The level of a tile as the worker draws it: whole steps. */
export interface Ground {
  level(x: number, y: number): number;
}

export const key = tileKey;
export const xy = (k: string): [number, number] => k.split(",").map(Number) as [number, number];

/** The 4 sides in the order of the columns of the sheets: the step to the neighbour, its direction, its join bit. */
export const SIDES: { dx: number; dy: number; dir: SceneDir; bit: number }[] = [
  { dx: 1, dy: 0, dir: "NE", bit: JOIN.NE },
  { dx: 0, dy: 1, dir: "NW", bit: JOIN.NW },
  { dx: -1, dy: 0, dir: "SW", bit: JOIN.SW },
  { dx: 0, dy: -1, dir: "SE", bit: JOIN.SE },
];
export const sideOf = (dx: number, dy: number): number => SIDES.findIndex((s) => s.dx === dx && s.dy === dy);

/** The 8 directions by the rows of an animated sheet, turning right from up the screen. */
export const DIRS: SceneDir[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** 16 headings for a move (dx, dy) on the map: the direction, and whether it takes the `_half` label. */
export function heading16(dx: number, dy: number): { dir: SceneDir; half: boolean; k: number } {
  const k = ((Math.round((45 - (Math.atan2(dy, dx) * 180) / Math.PI) / 22.5) % 16) + 16) % 16;
  return { dir: DIRS[k >> 1], half: k % 2 === 1, k };
}
export const heading8 = (dx: number, dy: number): SceneDir => DIRS[((Math.round((45 - (Math.atan2(dy, dx) * 180) / Math.PI) / 45) % 8) + 8) % 8];

/** The level under the point where a sprite of one tile stands, as the worker computes it (soft between tiles). */
export function levelAt(ground: Ground, x: number, y: number): number {
  const i = Math.floor(x + 1e-6), j = Math.floor(y + 1e-6), u = x - i, v = y - j;
  const a = ground.level(i, j);
  if (u < 0.001 && v < 0.001) return a;
  const b = u < 0.001 ? a : ground.level(i + 1, j), c = v < 0.001 ? a : ground.level(i, j + 1);
  const d = u < 0.001 ? c : v < 0.001 ? b : ground.level(i + 1, j + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export const round3 = (v: number): number => Math.round(v * 1000) / 1000;
