/**
 * The assets behind the entries of the rules: which sheets exist (the asset configs, ASSET_CONFIG_URL) and so
 * which picture a node has and which links to the asset apps resolve. Pure: nothing is offered that is not there.
 */
import { modelsOfBuild } from "@iso-engine/game/eraLook.ts";
import { FAUNA } from "@iso-engine/asset/isoLife/nature.ts";

export interface SheetConf {
  group: string;
  /** The PNG, relative to img/asset-opti. */
  src: string;
  imgWidth?: number;
  imgHeight?: number;
  images: { row: number; label?: string }[];
}

export type Assets = Map<string, SheetConf>;

export const assetsOf = (confs: SheetConf[]): Assets => new Map(confs.map((c) => [c.group, c]));

export interface Link {
  /** The app, the heading the link is listed under. */
  app: string;
  text: string;
  /** Path on the main server. */
  href: string;
}

/** A sheet in the Asset Manager, at the row of `label` when it has one. */
export function sheetLink(assets: Assets, group: string, text: string, label?: string): Link[] {
  const conf = assets.get(group);
  if (!conf || (label && !conf.images.some((i) => i.label === label))) return [];
  const path = encodeURI(conf.src);
  return [{ app: "Asset Manager", text, href: `/asset-manager/#${path}${label ? `@${encodeURIComponent(label)}` : ""}` }];
}

/** The rows of a sheet a harvest rule stands for: `name*` is every label that starts so, no label every plant. */
export function harvestLabels(assets: Assets, sheet: string, label: unknown): string[] {
  const all = (assets.get(sheet)?.images ?? []).flatMap((i) => (i.label ? [i.label] : []));
  if (typeof label !== "string" || !label) return all;
  return label.endsWith("*") ? all.filter((l) => l.startsWith(label.slice(0, -1))) : all.filter((l) => l === label);
}

export function harvestLinks(assets: Assets, sheet: string, label: unknown): Link[] {
  if (sheet === "Faune") {
    const beast = FAUNA[String(label)];
    return beast ? sheetLink(assets, `life_${beast}`, `Animal sheet life_${beast}`) : [];
  }
  const rows = harvestLabels(assets, sheet, label);
  if (!rows.length) return [];
  const own = typeof label === "string" && !!label;
  return [
    { app: "Voxel Environment", text: own ? `3D model ${rows[0]}` : `${sheet} models`, href: `/asset-voxel-env/#sheet/${sheet}/${encodeURIComponent(rows[0])}` },
    ...sheetLink(assets, sheet, `Sheet ${sheet}`, own ? rows[0] : undefined),
  ];
}

/** The 3D models of a building and their 2D sheets. */
export function buildLinks(assets: Assets, build: { id: string; building: string }): Link[] {
  if (!build.building) return [];
  return modelsOfBuild(build).flatMap((model) => [
    { app: "Voxel Building", text: `3D model ${model}`, href: `/asset-voxel-building/#${model}` },
    ...sheetLink(assets, `Single_${model}`, `2D sheet Single_${model}`),
  ]);
}

/** The iso icons of an item (drawn by code, shown by the Asset Manager). */
export const itemLinks = (assets: Assets, id: string): Link[] => [
  ...sheetLink(assets, "life_icons", "Item icon (iso)", `icon_${id}`),
  ...sheetLink(assets, "life_goods", "Carried goods sprite", `good_${id}`),
];
