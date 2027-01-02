/** What the building tools say of kits: the names of their roles, and the colours of a 3D kit. */
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { colorSets, OWN_COLORS } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import type { KitConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import type { KitRole } from "@iso-engine/generator/building/assemble/types.ts";

export const ROLE_NAMES: Record<KitRole, string> = { house: "Houses", hut: "Huts", fence: "Fences", corridor: "Corridors", yard: "Yards" };
export const ROLE_OPTIONS = Object.entries(ROLE_NAMES).map(([value, label]) => ({ value, label }));

/** The colours a kit shows in one of its sets ("" or "own": its own). */
export const kitColors = (kit: KitConf | undefined, colors = ""): string[] =>
  Object.values({ ...BUILDING_ARCHETYPES.get(kit?.archetype ?? "")?.palette, ...kit?.palette, ...kit?.colors?.[colors] }).map((c) => Array.isArray(c) ? c[0] : c);

/** The sets of colours of a kit, its own first ("" as a name). */
export const kitSets = (kit: KitConf): { set: string; label: string; colors: string[] }[] =>
  colorSets(kit).map((c) => ({ set: c === OWN_COLORS ? "" : c, label: c === OWN_COLORS ? "own colours" : c, colors: kitColors(kit, c) }));
