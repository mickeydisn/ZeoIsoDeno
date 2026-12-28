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
  [/^man_/, "figures", `${ISO_LIFE}/people.ts`],
  [/^vox_/, "figures", "libs/3d/character/isoCast.ts"],
  [/^beast_/, "figures", `${ISO_LIFE}/animals.ts`],
  [/^veh_(locomotive|tender|wagon|electric)|^ramp_cars|^load_wagon|^ramp_loads/, "Vehicles", `${PLACEABLE}/trainFigures.ts`],
  [/^veh_robot_porteur|^veh_avion/, "Vehicles", `${ISO_LIFE}/machines.ts`],
  [/^veh_|^load_/, "Vehicles", "apps/game-iso2/tools/isoLife/vehicles.ts"],
  [/^bridge_arches/, "Bridges", `${PLACEABLE}/isoViaduct.ts`],
  [/^bridge_viaduct/, "Bridges", `${ISO_LIFE}/viaduct.ts`],
  [/^bridge_/, "Bridges", `${ISO_LIFE}/bridges.ts`],
  [/^path_borders/, "Roads, rails and belts", `${ISO_LIFE}/pathBorders.ts`],
  [/^path_ends/, "Roads, rails and belts", `${ISO_LIFE}/pathEnds.ts`],
  [/^(paths|rails|belts)/, "Roads, rails and belts", `${ISO_LIFE}/track.ts`],
  [/^ramp/, "Roads, rails and belts", `${ISO_LIFE}/relief.ts`],
  [/^ways/, "Works", `${ISO_LIFE}/waysUp.ts`],
  [/^(works|arm)/, "Works", `${ISO_LIFE}/works.ts`],
  [/^tree_/, "Trees", `${ISO_LIFE}/trees.ts`],
  [/^rocks/, "Rocks", `${ISO_LIFE}/rocks.ts`],
  [/^nature/, "Nature", `${ISO_LIFE}/nature.ts`],
  [/^(canal|water)/, "Ground and water", `${ISO_LIFE}/canal.ts`],
  [/^sides/, "Ground and water", `${ISO_LIFE}/relief.ts`],
  [/^ground/, "Ground and water", `${ISO_LIFE}/ground.ts`],
  [/^fx/, "Icons and effects", `${ISO_LIFE}/effects.ts`],
  [/^(icons|goods)/, "Icons and effects", `${ISO_LIFE}/icons.ts`],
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
