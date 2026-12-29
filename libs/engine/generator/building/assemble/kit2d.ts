/**
 * A 3D kit drawn in 2D: its sheet (one row per piece, variant and level slice), the configs that carry the sheet to
 * the Asset Manager, and the 2D kit made of it. Every 3D kit has one 2D kit per set of colours:
 *
 *   asset-voxel-building-kit/<kit>.json --builder--> img/asset-gen/voxel-kit/3d-<kit>.png --Row Composer-->
 *   img/asset-opti/voxel-kit/3d-<kit>.png --Asset Manager (3d-<kit>.json)--> asset-building-kit/3d-<kit>.json
 *
 * Pure.
 */
import { ASSET_GEN_DIRECTORY_PATH } from "../../../config/paths.ts";
import type { Raster } from "../../../raster/raster.ts";
import { KIT_VARIANTS } from "./assemble.ts";
import { pieceFace, PIECES } from "./pieces.ts";
import { ASSEMBLE_VERSION, type BuildingKit, type KitRole } from "./types.ts";
import type { TileDef } from "../types.ts";
import { assetConfigFor, composerConfigFor } from "../../../asset/voxelEnv/exports.ts";
import type { ModelConf, SheetConf } from "../../../asset/voxelEnv/types.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../voxelBuilding/conf.ts";
import { canStack, kit2dName, OWN_COLORS, VOXEL_KIT_GEN_DIR } from "../../voxelBuilding/relations.ts";
import { lookSheetRows, renderLookSheet, type SheetRowFaces } from "../../voxelBuilding/sheet.ts";
import type { KitConf, LookConf } from "../../voxelBuilding/types.ts";

const MGROUP = "voxel-kit";

/** What each 3D recipe is for. */
const ROLE_OF: Record<string, KitRole> = { house: "house", hut: "hut", fence: "fence", corridor: "corridor", yard: "yard", craft1: "house", craft2: "house", harvest: "house", farm2: "house", craft3: "house", store1: "house", store2: "house", charpente: "house", house3: "house", store3: "house", warehouse3: "house", warehouse4: "house", warehouseline: "corridor", storeway: "corridor", research: "house", homes: "house", age1court: "house", tradepost: "house", crafts: "house", quarters: "house", quarters7: "house", house4: "house", harvestHouses: "house", homes1Slim: "house", atelier2: "house", atelier3: "house", atelier4: "house", atelier6: "house", storehouse1: "house", storehouse2: "house", storehouse3: "house", storehouse4: "house", storehouse6: "house", farmHouses: "house", carriers: "house", monorail: "house" };
export const kitRole = (kit: Pick<KitConf, "archetype">): KitRole => ROLE_OF[kit.archetype] ?? "yard";

/** Its PNG, relative to the repository root. */
export const kit2dOutput = (kit: string, colors?: string): string => `${ASSET_GEN_DIRECTORY_PATH}/${VOXEL_KIT_GEN_DIR}/${kit2dName(kit, colors)}.png`;

/** The pieces a 3D kit draws: those of its role; a house may also stand alone with its door, as a hut. */
const kitPieces = (role: KitRole) => PIECES.filter((p) => p.roles.includes(role) || (role === "house" && p.roles.includes("hut")));

/** Every piece the role draws, as the tiles of a building of one layer, "K". */
export function kitTiles(role: KitRole): { startTileOptions: TileDef[]; listFaceKey: TileDef[] } {
  return {
    startTileOptions: [],
    listFaceKey: kitPieces(role).map((p) =>
      ({ name: p.id, layer: "K", face: pieceFace(p.id), weight: 1, allowMove: false, isFrise: false, color: "", variants: [] }) as unknown as TileDef
    ),
  };
}

/** A look of that one layer, in one set of colours. */
export function kitLook(kitName: string, kit: KitConf, colors = OWN_COLORS, storeys?: number): LookConf {
  const palette = kit.colors?.[colors];
  return { version: VOXEL_BUILDING_CONF_VERSION, building: kitName, description: "", seed: 1, layers: { K: { kit: kitName, variants: KIT_VARIANTS, ...(storeys && canStack(kit) ? { storeys } : {}), ...(palette ? { palette } : {}) } }, tiles: {} };
}

/** The sheet as pixels, with its rows (labels `3d-<kit>_<piece>_<variant>_<slice>`). */
export function renderKitSheet(name: string, kit: KitConf, colors: string, envModels: Record<string, ModelConf>): { image: Raster; rows: SheetRowFaces[]; problems: string[] } {
  const r = renderLookSheet(name, kitLook(name, kit, colors, 2), kitTiles(kitRole(kit)), { [name]: kit }, envModels);
  return { ...r, rows: r.rows.map((row) => ({ ...row, label: `${kit2dName(name, colors)}_${row.tile}_${row.variant}_${row.slice}` })) };
}

/** The rows only, with nothing drawn: what the 2D kit and the asset labels need. */
export function renderKitRows(name: string, kit: KitConf, colors: string, envModels: Record<string, ModelConf>): { rows: SheetRowFaces[]; problems: string[] } {
  const r = lookSheetRows(name, kitLook(name, kit, colors, 2), kitTiles(kitRole(kit)), { [name]: kit }, envModels);
  return { ...r, rows: r.rows.map((row) => ({ ...row, label: `${kit2dName(name, colors)}_${row.tile}_${row.variant}_${row.slice}` })) };
}

type Rows = Pick<SheetRowFaces, "label" | "tile" | "variant" | "slice">[];
const asSheet = (name: string, rows: number): SheetConf => ({
  version: VOXEL_BUILDING_CONF_VERSION,
  out: `${VOXEL_KIT_GEN_DIR}/${name}.png`,
  rows: Array.from({ length: rows }, (_, i) => ({ label: `${name}_${i}`, model: "-", seed: 0 })),
});

/** The Row Composer config of the folder: each sheet (name -> number of rows) exported whole. */
export const kitComposer = (sheets: Record<string, number>) =>
  composerConfigFor(Object.entries(sheets).map(([name, n]) => asSheet(name, n)), VOXEL_KIT_GEN_DIR);

/** The Asset Manager config of a sheet. */
export const kitAssets = (name: string, rows: Rows) => ({
  ...assetConfigFor({ ...asSheet(name, 0), rows: rows.map((r) => ({ label: r.label, model: "-", seed: 0 })) }, VOXEL_KIT_GEN_DIR),
  mgroup: MGROUP,
});

/** The 2D kit: each piece picks one of its variants, a stack of level slices. */
export function kit2dOf(kitName: string, kit: KitConf, colors: string, rows: Rows): BuildingKit {
  const role = kitRole(kit);
  const out: BuildingKit = {
    version: ASSEMBLE_VERSION, role, description: kit.description,
    from: { kit: kitName, ...(colors === OWN_COLORS ? {} : { colors }) }, ...(canStack(kit) ? { levels: 2 as const } : {}), pieces: {},
  };
  for (const r of rows) {
    const piece = out.pieces[r.tile] ??= { variants: [] };
    const v = piece.variants[r.variant] ??= { weight: 1, assets: [] };
    v.assets.push({ key: r.label, keyR: 0, h: r.slice });
  }
  for (const p of Object.values(out.pieces)) p.variants = p.variants.filter(Boolean);
  return out;
}
