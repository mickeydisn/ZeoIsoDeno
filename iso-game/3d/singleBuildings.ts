/**
 * The list of every single building the 3D game draws, for the Voxel Building app. Made from what the game
 * itself reads (PLACEABLES, its kits, the rules): never written by hand. Pure.
 */
import { modelsOfBuild } from "@iso-engine/game/sites/eraLook.ts";
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { LATER, PLACEABLE_DATA, PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";

export type BuildingGroup = "Buildings" | "Vehicles and boats" | "Decor and landmarks";

/** A build of a rules file that draws this model. */
export interface RuleUse {
  file: string;
  id: string;
  name: string;
  age: number;
}

export interface SingleBuilding {
  id: string;
  label: string;
  w: number;
  h: number;
  group: BuildingGroup;
  /** The recipe's family: the archetype of its kit. */
  family: string;
  familyLabel: string;
  /** The `piece` of its kit, when it has one. */
  piece: string;
  /** The first age of a rule that draws it (0: no rule). */
  age: number;
  rules: RuleUse[];
}

export type RulesFiles = Record<string, { builds?: { id: string; name: string; building: string; age: number }[] }>;

// the moving things: no footprint
const VEHICLES = new Set(LATER.filter((s) => (s.kit === "vehicle" || s.kit === "boats") && s.size === 0).map((s) => s.id));

export function singleBuildings(rules: RulesFiles): SingleBuilding[] {
  const uses = new Map<string, RuleUse[]>();
  for (const [file, doc] of Object.entries(rules)) {
    for (const b of doc.builds ?? []) {
      for (const model of modelsOfBuild(b)) {
        const list = uses.get(model) ?? [];
        list.push({ file, id: b.id, name: b.name, age: b.age });
        uses.set(model, list);
      }
    }
  }
  return PLACEABLES.map((p) => {
    const kit = PLACEABLE_DATA.kits[PLACEABLE_DATA.looks[p.id].layers.H.kit];
    const used = (uses.get(p.id) ?? []).sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));
    return {
      id: p.id,
      label: p.label,
      w: p.w,
      h: p.h,
      group: VEHICLES.has(p.id) ? "Vehicles and boats" : used.length ? "Buildings" : "Decor and landmarks",
      family: kit.archetype,
      familyLabel: BUILDING_ARCHETYPES.get(kit.archetype)!.label,
      piece: String(kit.params.piece ?? ""),
      age: used[0]?.age ?? 0,
      rules: used,
    };
  });
}
