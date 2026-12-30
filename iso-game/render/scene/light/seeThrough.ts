/** A building with the player behind it is seen through: does it cover him, and how its alpha comes. */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { isBehind } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneLand } from "../ground/land.ts";
import type { Cell } from "../sheets/sheets.ts";

/** Alpha of a building with the player behind it, and how fast it comes (per second). */
export const FADED = 0.4;
const FADE_SPEED = 5;

export interface PlayerSpot {
  x: number;
  y: number;
}

/** Does this picture hide the player's body? `z`: the level it stands on. */
export function covers(land: SceneLand, cell: Cell, x: number, y: number, z: number, w: number, h: number, player: PlayerSpot): boolean {
  if (!isBehind({ ...player, w: 1, h: 1 }, { x, y, w, h })) return false;
  const [ax, ay] = cellAnchor(cell.shape, w, h), pz = land.levelAt(player.x, player.y);
  // the middle of the player's body, in sheet px of the picture's cell
  const px = ax + ((player.x - player.y) - (x - y)) * SX * SHEET_SCALE;
  const py = ay - (((player.x + player.y) - (x + y)) * SY + (pz - z) * LEVEL_PX + 30) * SHEET_SCALE;
  return px > cell.box.x0 && px < cell.box.x1 && py > cell.box.y0 && py < cell.box.y1;
}

/** The alpha `dt` seconds later, on its way to `goal`. */
export function fadeTo(fade: number, goal: number, dt: number): number {
  const step = FADE_SPEED * dt * (1 - FADED);
  return Math.abs(goal - fade) <= step ? goal : fade + Math.sign(goal - fade) * step;
}
