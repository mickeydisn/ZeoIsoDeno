/**
 * The tiles a building takes on the ground, by its `building` (the look's id), for what has no 3D: the
 * robot player, a plan. The sizes are those of the placed buildings (voxelBuilding/placeable/buildings.json);
 * the decor sold by the unit takes one tile.
 */
import rows from "../../generator/voxelBuilding/placeable/buildings.json" with { type: "json" };
import { DECOR } from "../../generator/voxelBuilding/placeable/placeables/decor.ts";

const SIZES = new Map<string, { w: number; h: number }>([
  ...rows.map(({ id, w, h }) => [id, { w, h }] as const),
  ...DECOR.map((d) => [d.id, { w: 1, h: 1 }] as const),
]);

/** Its width and height in tiles, or undefined when nothing is known of it (0 x 0: a small thing without tiles). */
export const footprintOf = (building: string): { w: number; h: number } | undefined => SIZES.get(building);
/** Every building known here. */
export const FOOTPRINTS: ReadonlyMap<string, { w: number; h: number }> = SIZES;
