// Define a compatible canvas type for both Deno and browser
type CanvasType = OffscreenCanvas; // | import("jsr:@gfx/canvas@0.5.6").Canvas;
// type ImageType = ImageBitmap; // | import("jsr:@gfx/canvas@0.5.6").Image;

import {
  assetCellName,
  assetCellSize,
  assetImageCells,
  assetImageSrc,
  assetSrcPath,
  TypeAssetGroupConfig,
  TypeAssetImageConfig,
} from "@iso-engine/asset/sheetConfig.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { colorVariation } from "./assetUtils.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import { log } from "@iso-engine/core/log.ts";

export type TypeAsset = {
  group: string;
  label: string;
  cimage: OffscreenCanvas;
  /** A whole-footprint picture (a building of Iso game 2): where its footprint's middle is in the cell. */
  place?: { anchor: [number, number]; footprint: [number, number] };
};

/** Absolute origin, so URLs resolve the same in the web worker. */
const originUrl = (): string =>
  typeof self !== "undefined" && self.location ? self.location.origin : "";

/** Every asset group config, from the server. */
async function fetchAssetConfig(): Promise<TypeAssetGroupConfig[]> {
  const response = await fetch(`${originUrl()}${ASSET_CONFIG_URL}`);
  if (!response.ok) throw new Error(`Failed to load ${ASSET_CONFIG_URL} (status: ${response.status})`);
  return await response.json();
}

export class AssetLoaderOpti {
  assetList: TypeAssetGroupConfig[];
  assetTree: Record<string, TypeAsset> = {};
  countLoad: number = 0;

  constructor() {
    this.assetList = [];
  }

  /**
   * Creates a loader and loads its sheets: `assetList`, or every config of
   * iso-config/asset-manager (fetched from the server).
   */
  static async create(
    assetList?: TypeAssetGroupConfig[],
  ): Promise<AssetLoaderOpti> {
    const loader = new AssetLoaderOpti();
    await loader.loadAssetFiles(
      // a `lazy` group is loaded only by who lists it
      assetList ?? (await fetchAssetConfig()).filter((g) => !g.lazy),
    );
    return loader;
  }

  async loadAssetFiles(assetList: TypeAssetGroupConfig[]) {
    this.assetList = assetList;
    await this.loadSheets(assetList);
  }

  /**
   * Loads, of the current configs, what draws `keys` and this loader lacks (a world changed by a page with more
   * assets). `assetList` (the palettes) and the assets already there stay as they are.
   */
  async loadMissing(keys: Set<string>, all?: TypeAssetGroupConfig[]) {
    const wanted = new Set<string>();
    for (const key of keys) {
      const base = key.split("#")[0];
      wanted.add(base).add(base.replace(/_(NE|NW|SW|SE|N|S|E|W)(_\d+)?$/, ""));
    }
    const has = new Set(this.assetList.flatMap((g) => g.images.map((i) => i.label)));
    for (const label of wanted) if (has.has(label) || this.assetTree[`${label}_NE`]) wanted.delete(label);
    if (!wanted.size) return;
    const groups = (all ?? await fetchAssetConfig()).filter((g) => g.images?.some((i) => wanted.has(i.label)));
    await this.loadSheets(groups, true);
  }

  private async loadSheets(assetList: TypeAssetGroupConfig[], keep = false) {

    async function loadImage(url: string): Promise<ImageBitmap> {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `Failed to load image: ${url} (status: ${response.status})`,
        );
      }
      return createImageBitmap(await response.blob()); // No <img>, direct GPU data
    }

    const baseUrl = originUrl();

    // One fetch per PNG: the sheet, or each file of a folder group.
    const promises = assetList.flatMap(
      (assetInfo: TypeAssetGroupConfig): Promise<void>[] => {
        const srcs = [
          ...new Set(
            (assetInfo.images ?? []).map((im) => assetImageSrc(assetInfo, im)),
          ),
        ];
        return srcs.map(async (src) => {
          this.countLoad++;
          try {
            const url = `${baseUrl}/${assetSrcPath(src)}`;
            log.debug(`Loading asset: ${url}`);
            const image: ImageBitmap = await loadImage(url);
            this.loadAssetImage(assetInfo, image, src, keep);
          } catch (e) {
            log.error(`Failed to load asset ${src}:`, e);
          }
        });
      },
    );
    await Promise.all(promises);
  }

  /**
   * Cuts every image of the group read from `src` into its cells:
   * `<label>_<DIR>`. An animation frame is `<label>_<DIR>_<frame>`; frame 0
   * is also `<label>_<DIR>` (the still asset).
   */
  private loadAssetImage(
    assetInfo: TypeAssetGroupConfig,
    sourceImg: ImageBitmap,
    src: string,
    /** An asset already there is not replaced. */
    keep: boolean,
  ): void {
    const { w, h } = assetCellSize(assetInfo);

    const cutImage = (col: number, row: number, whole: boolean) => {
      const destCanvas = new OffscreenCanvas(whole ? w : ASSET_CELL_W, whole ? h : ASSET_CELL_H);
      const ctx = destCanvas.getContext("2d", { willReadFrequently: true });
      if (ctx == null) return destCanvas;
      ctx.drawImage(sourceImg, w * col, h * row, w, h, 0, 0, w, h);
      return destCanvas;
    };

    assetInfo.images.forEach((info: TypeAssetImageConfig, idx: number) => {
      if (assetImageSrc(assetInfo, info) !== src) return;
      const place = info.anchor && info.footprint ? { anchor: info.anchor, footprint: info.footprint } : undefined;
      // of a building's sheet only the building itself is drawn here (not its loads and lights)
      if (place && !info.label.startsWith("bld_")) return;
      for (const cell of assetImageCells(assetInfo.imgType, info, idx)) {
        const cimage = cutImage(cell.col, cell.row, !!place);
        const names = [assetCellName(info.label, cell)];
        if (cell.frame === 0) names.push(`${info.label}_${cell.dir}`);
        for (const label of names) {
          if (keep && this.assetTree[label]) continue;
          this.assetTree[label] = {
            "group": assetInfo.group,
            "label": label,
            "cimage": cimage,
            place,
          };
        }
      }
    });
  }

  /** Set for a whole-footprint picture, which is drawn by its anchor. */
  placeOf(key: string) {
    return this.assetTree[key]?.place;
  }

  getAsset(key: string) {
    if (this.assetTree[key]) {
      return this.assetTree[key].cimage;
    } else {
      const [keyParent, canvasFilter] = key.split("#");

      if (this.assetTree[keyParent]) {
        const parentCimage = this.assetTree[keyParent].cimage;

        const canvasFilterConf = canvasFilterStrToValue(
          canvasFilter,
        );

        const newCimage = colorVariation(
          parentCimage,
          canvasFilterConf,
        );
        if (newCimage) {
          this.assetTree[key] = {
            ...this.assetTree[keyParent],
            cimage: newCimage,
          };
          return this.assetTree[key].cimage;
        }
      }
    }
  }
}
