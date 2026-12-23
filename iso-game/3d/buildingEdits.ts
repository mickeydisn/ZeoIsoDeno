/**
 * The edits of Voxel Building laid over the recipes, for everything that draws a single building through
 * placeable(): the 3D game, the menu photos, the Voxel Building view and its 2D export. Pure.
 */
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { type BuildingEdit, isEmptyEdit } from "@iso-engine/generator/voxelBuilding/edits.ts";
import { planTiles, planParams, tileSeed } from "@iso-engine/generator/voxelBuilding/generate.ts";
import { modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { PlaceableData } from "./placeableData.ts";

const edits = new Map<string, BuildingEdit>();

/** Replaces the edit of building `id` (null or empty: back to the recipe). */
export function setEdit(id: string, edit: BuildingEdit | null): void {
  if (edit && !isEmptyEdit(edit)) edits.set(id, edit);
  else edits.delete(id);
}

/** `data` with the edit of `id` in its look and kit; `data` itself when there is none. */
export function editedData(data: PlaceableData, id: string): PlaceableData {
  const e = edits.get(id);
  if (!e) return data;
  const look = data.looks[id], H = look.layers.H, kit = data.kits[H.kit];
  return {
    buildings: data.buildings,
    looks: { ...data.looks, [id]: { ...look, layers: { ...look.layers, H: { ...H, palette: { ...H.palette, ...e.colors }, overrides: { ...H.overrides, ...e.params } } } } },
    kits: { ...data.kits, [H.kit]: { ...kit, materials: { ...kit.materials, ...e.materials } } },
  };
}

export interface EditableRole {
  role: string;
  color: string;
  material: string;
}

/** What of building `id` can be edited, as the recipe has it: the roles it draws and the numbers its kit sets. */
export function editable(data: PlaceableData, id: string): { roles: EditableRole[]; params: Record<string, number | [number, number]> } {
  const look = data.looks[id], { plans } = planTiles(look, data.buildings[id], data.kits), plan = plans[0];
  const arch = BUILDING_ARCHETYPES.get(plan.kit.archetype)!;
  const prims = arch.generate(planParams(plan), plan.shape, { seed: tileSeed(look, plan.tile, 0), envModels: {} });
  const roles = [...new Set(modelFaces(prims).map((f) => f.role.split("^")[0]))].filter((r) => !r.startsWith("env.") && r !== "fire").sort();
  const palette: Record<string, string | string[]> = { ...arch.palette, ...plan.kit.palette, ...plan.palette };
  const params: Record<string, number | [number, number]> = {};
  for (const [key, v] of Object.entries(plan.kit.params)) {
    // `fill` is the stock level: the game sets it
    if (key === "fill") continue;
    if (typeof v === "number") params[key] = v;
    else if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number")) params[key] = v as [number, number];
  }
  return {
    roles: roles.map((role) => {
      const c = palette[role];
      return { role, color: (Array.isArray(c) ? c[0] : c) ?? "#808080", material: plan.kit.materials?.[role] ?? arch.materials?.[role] ?? "none" };
    }),
    params,
  };
}
