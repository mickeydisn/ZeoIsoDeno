/**
 * Which placeable model a building of the rules shows (its age, its look by number) and the tiles it takes.
 * One answer for the 3D views, the iso game and the iso sheets. Pure.
 */
import type { BuildDef, Point } from "../../../game/types.ts";
import { BLOCKS, eraModel, HUTS } from "../../../game/sites/eraLook.ts";
import { SQUARE, totemSquare } from "../../../game/goals/totem.ts";
import { footprint, footprintSize, PLACEABLES } from "./placeable.ts";

/** The model of a building of the rules (number `n` when it is known), or null: it cannot be placed yet. */
export function modelOf(def: BuildDef, n = 0, age = 1): string | null {
  // numbers in a row do not give the same front twice
  const id = def.building === "campement_a" ? HUTS[n % HUTS.length] : def.building === "immeuble_a" ? BLOCKS[n % BLOCKS.length] : eraModel(def, age);
  return PLACEABLES.some((p) => p.id === id) ? id : null;
}

/** The same model on the tiles a building really has: a totem of an older game that stayed 2 x 2 (game/goals/totem.ts). */
export const fitModel = (model: string, cells: number): string => model === totemSquare(1) && cells < SQUARE * SQUARE ? "totem_clan" : model;

/** The tiles a building takes when the mouse is at `at` (a point of the ground, z towards the south): centred on it. */
export function cellsAt(model: string, at: { x: number; z: number }): Point[] {
  const { w, h } = footprintSize(model);
  return footprint(model, { x: Math.round(at.x - w / 2), y: Math.round(at.z - h / 2) });
}
