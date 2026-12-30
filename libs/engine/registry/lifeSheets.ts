/**
 * The sheets of Iso game 2 that are code (libs/engine/asset/isoLife), sorted by what they show, and the file that draws
 * each: for the tools that show them. Which sheets there are is read from the Asset Manager's groups. Pure.
 */
import type { TypeAssetGroupConfig } from "../asset/sheetConfig.ts";

export type LifeKind = "figures" | "Vehicles" | "Bridges" | "Roads, rails and belts" | "Works" | "Trees" | "Rocks" | "Nature" | "Ground and water" | "Icons and effects";

const ISO_LIFE = "libs/engine/asset/isoLife";
const PLACEABLE = "libs/engine/generator/voxelBuilding/placeable";
/** The start of a group's name after "life_" -> what it is, and who draws it. The first that fits. */
const KINDS: [RegExp, LifeKind, string][] = [
  [/^man_/, "figures", `${ISO_LIFE}/living/people.ts`],
  [/^vox_/, "figures", "libs/3d/character/isoCast.ts"],
  [/^beast_/, "figures", `${ISO_LIFE}/living/animals.ts`],
  [/^veh_robot_porteur|^veh_avion/, "Vehicles", `${ISO_LIFE}/living/machines.ts`],
  [/^veh_|^load_/, "Vehicles", "apps/game-iso2/tools/isoLife/vehicles.ts"],
  [/^bridge_arches/, "Bridges", `${PLACEABLE}/iso/viaduct.ts`],
  [/^bridge_viaduct/, "Bridges", `${ISO_LIFE}/ways/viaduct.ts`],
  [/^bridge_/, "Bridges", `${ISO_LIFE}/ways/bridges.ts`],
  [/^path_borders/, "Roads, rails and belts", `${ISO_LIFE}/ways/pathBorders.ts`],
  [/^path_ends/, "Roads, rails and belts", `${ISO_LIFE}/ways/pathEnds.ts`],
  [/^(paths|rails|belts)/, "Roads, rails and belts", `${ISO_LIFE}/ways/track.ts`],
  [/^ramp/, "Roads, rails and belts", `${ISO_LIFE}/ways/relief.ts`],
  [/^ways/, "Works", `${ISO_LIFE}/ways/waysUp.ts`],
  [/^(works|arm)/, "Works", `${ISO_LIFE}/ways/works.ts`],
  [/^tree_/, "Trees", `${ISO_LIFE}/land/trees.ts`],
  [/^rocks/, "Rocks", `${ISO_LIFE}/land/rocks.ts`],
  [/^nature/, "Nature", `${ISO_LIFE}/land/nature.ts`],
  [/^(canal|water)/, "Ground and water", `${ISO_LIFE}/ways/canal.ts`],
  [/^sides/, "Ground and water", `${ISO_LIFE}/ways/relief.ts`],
  [/^ground/, "Ground and water", `${ISO_LIFE}/land/ground.ts`],
  [/^fx/, "Icons and effects", `${ISO_LIFE}/effects.ts`],
  [/^(icons|goods)/, "Icons and effects", `${ISO_LIFE}/icons/icons.ts`],
];
const BUILT: LifeKind[] = ["Vehicles", "Bridges", "Roads, rails and belts", "Works"];
const NATURE: LifeKind[] = ["Trees", "Rocks", "Nature", "Ground and water"];

export const isLifeSheet = (g: Pick<TypeAssetGroupConfig, "group" | "mgroup">): boolean => g.mgroup === "life" && g.group.startsWith("life_");

/** What the sheet shows and the file that draws it; undefined: not one of these sheets. */
export function lifeSheet(group: string): { kind: LifeKind; source: string; label: string } | undefined {
  if (!group.startsWith("life_")) return undefined;
  const name = group.slice(5), found = KINDS.find(([re]) => re.test(name));
  const words = name.replace(/^(veh|tree|bridge)_/, "").replaceAll("_", " ");
  return found && { kind: found[1], source: found[2], label: words[0].toUpperCase() + words.slice(1) };
}

const ofKinds = (sheets: TypeAssetGroupConfig[], kinds: LifeKind[]) =>
  sheets.filter(isLifeSheet).map((g) => g.group).filter((g) => kinds.includes(lifeSheet(g)?.kind ?? "figures"));
/** What is built or rolls: shown in Voxel Building. */
export const lifeBuildings = (sheets: TypeAssetGroupConfig[]) => ofKinds(sheets, BUILT);
/** The environment: shown in Voxel Environment. */
export const lifeNature = (sheets: TypeAssetGroupConfig[]) => ofKinds(sheets, NATURE);
