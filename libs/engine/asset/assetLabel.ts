import { assetCellSize, assetImageCells, assetImageSrc, type TypeAssetGroupConfig } from "./sheetConfig.ts";

/** The Asset Manager label of an asset key: "rockLarge_NE#C110" -> "rockLarge" (no direction, no `#` part). */
export const itemAsset = (key: string): string => /^(.*?)(_NE|_SE|_SW|_NW)?(#.*)?$/.exec(key)![1];

/** The labels of an Asset Manager config value (`images[].label`). */
export function assetLabelsOf(value: unknown): string[] {
  const images = value && typeof value === "object" ? (value as { images?: unknown }).images : undefined;
  return (Array.isArray(images) ? images : [])
    .map((im) => String((im && typeof im === "object" ? (im as { label?: unknown }).label : "") ?? ""))
    .filter(Boolean);
}

/** One label of the Asset Manager, as the tools draw it: where its cells are. */
export interface AssetLabelInfo {
  label: string;
  /** Its asset config (file name) and menu group. */
  group: string;
  mgroup: string;
  /** The PNG it is cut from, relative to img/asset-opti (ASSET_DIRECTORY_PATH). */
  src: string;
  /** Cell size in the PNG. */
  w: number;
  h: number;
  /** The cell of each direction (NE, NW, SW, SE, ...): column and row in the PNG (frame 0 for an animation). */
  cells: Record<string, { col: number; row: number }>;
}

/** Every label of the asset configs, in config order (the first one wins when a label is twice). */
export function assetLabelIndex(groups: readonly TypeAssetGroupConfig[]): AssetLabelInfo[] {
  const seen = new Set<string>();
  const out: AssetLabelInfo[] = [];
  for (const g of groups) {
    const { w, h } = assetCellSize(g);
    (g.images ?? []).forEach((image, idx) => {
      if (!image?.label || seen.has(image.label)) return;
      seen.add(image.label);
      const cells: AssetLabelInfo["cells"] = {};
      for (const c of assetImageCells(g.imgType, image, idx)) {
        if (c.frame === undefined || c.frame === 0) cells[c.dir] ??= { col: c.col, row: c.row };
      }
      out.push({ label: image.label, group: g.group, mgroup: g.mgroup ?? "", src: assetImageSrc(g, image), w, h, cells });
    });
  }
  return out;
}
