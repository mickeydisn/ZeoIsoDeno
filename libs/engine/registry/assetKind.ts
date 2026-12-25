/**
 * What a sheet of the asset folder shows: one kind and a sub-group of it, worked out from what is there (the life
 * sheets' own kinds, the config's mgroup and group, else the sheet's folder). No list of sheets by hand. Pure.
 *
 *   assetKind("life/life_man_cook_f.png", config)   { kind: "animated", sub: "People" }
 */
import { lifeSheet, type LifeKind } from "./lifeSheets.ts";

/** The kinds, in the order they are listed. */
export const ASSET_KINDS = [
  { id: "buildings", label: "Buildings" },
  { id: "environment", label: "Environment" },
  { id: "ways", label: "Roads and bridges" },
  { id: "animated", label: "Animated" },
  { id: "items", label: "Items and icons" },
  { id: "other", label: "Other" },
] as const;
export type AssetKindId = typeof ASSET_KINDS[number]["id"];

export interface AssetKind {
  kind: AssetKindId;
  sub: string;
}

const of = (kind: AssetKindId, sub: string): AssetKind => ({ kind, sub });

const LIFE: Record<Exclude<LifeKind, "figures">, AssetKind> = {
  Vehicles: of("animated", "Vehicles"),
  Bridges: of("ways", "Bridges"),
  "Roads, rails and belts": of("ways", "Roads, rails and belts"),
  Works: of("ways", "Works"),
  Trees: of("environment", "Trees"),
  Rocks: of("environment", "Rocks"),
  Nature: of("environment", "Plants and nature"),
  "Ground and water": of("environment", "Ground and water"),
  "Icons and effects": of("items", "Icons and effects"),
};

/** `path`: the sheet in the asset folder. `config`: its group, when it has one. */
export function assetKind(path: string, config?: { group: string; mgroup: string }): AssetKind {
  const folder = path.split("/")[0], file = path.replace(/\/+$/, "").split("/").pop()!.replace(/\.png$/i, "");
  const name = config?.group ?? file, mgroup = config?.mgroup ?? "";
  const life = lifeSheet(name);
  if (life) {
    if (life.kind !== "figures") return LIFE[life.kind];
    return of("animated", name.startsWith("life_beast_") ? "Animals" : "People");
  }
  // the copies Iso game keeps (iso-config/v1)
  if (folder === "v1") return of("other", "Old copies (v1)");
  if (folder.startsWith("perso")) return of("animated", "People");
  if (folder === "voxel-single" || mgroup.startsWith("4xBld")) return of("buildings", "Single buildings");
  if (folder === "voxel-kit") {
    const kit = /^3d-(house|hut|fence|corridor|yard)/.exec(name)?.[1];
    const subs: Record<string, string> = { house: "Kits: houses", hut: "Kits: houses", fence: "Kits: fences", corridor: "Kits: corridors", yard: "Kits: yards" };
    return of("buildings", kit ? subs[kit] : "Kits: other");
  }
  if (folder === "voxel-building") return of("buildings", "Kits: whole buildings");
  if (folder === "banana3" && /^(Fence|Roof|Wall|Walk|Tunnel)/.test(name)) {
    return of("buildings", "Picture kits: walls, roofs, fences");
  }
  if (folder === "structure") return of("buildings", "Structures");
  if (folder === "environement" || folder === "voxel-env") {
    return of("environment", /tree/i.test(name) ? "Trees" : /rock/i.test(name) ? "Rocks" : "Plants and nature");
  }
  if (folder.includes("items") && folder !== "") return of("items", "Items");
  return of("other", "Other");
}
