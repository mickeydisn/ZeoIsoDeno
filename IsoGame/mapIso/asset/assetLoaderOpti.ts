// Define a compatible canvas type for both Deno and browser
type CanvasType = OffscreenCanvas; // | import("jsr:@gfx/canvas@0.5.6").Canvas;
// type ImageType = ImageBitmap; // | import("jsr:@gfx/canvas@0.5.6").Image;

import {
  assetCellSize,
  assetImageCells,
  assetSrcPath,
  fetchAssetConfig,
  TypeAssetGroupConfig,
  TypeAssetImageConfig,
} from "./assetOptiConfig.ts";
import { ASSET_CELL_H, ASSET_CELL_W } from "../../../IsoConf/Constant.ts";
import { canvasFilterStrToValue, colorVariation } from "./assetUtils.ts";

export type TypeAsset = {
  group: string;
  label: string;
  cimage: OffscreenCanvas;
};

/** Absolute origin, so URLs resolve the same in the web worker. */
const originUrl = (): string =>
  typeof self !== "undefined" && self.location ? self.location.origin : "";

export class AssetLoaderOpti {
  assetList: TypeAssetGroupConfig[];
  assetTree: Record<string, TypeAsset> = {};
  countLoad: number = 0;

  constructor() {
    this.assetList = [];
  }

  /**
   * Creates a loader and loads its sheets: `assetList`, or every config of
   * IsoConf/asset-manager (fetched from the server).
   */
  static async create(
    assetList?: TypeAssetGroupConfig[],
  ): Promise<AssetLoaderOpti> {
    const loader = new AssetLoaderOpti();
    await loader.loadAssetFiles(assetList ?? await fetchAssetConfig(originUrl()));
    return loader;
  }

  async loadAssetFiles(assetList: TypeAssetGroupConfig[]) {
    this.assetList = assetList;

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

    const promises = this.assetList.map(
      async (assetInfo: TypeAssetGroupConfig): Promise<void> => {
        this.countLoad++;
        try {
          const url = `${baseUrl}/${assetSrcPath(assetInfo.src)}`;
          console.log(`Loading asset: ${url}`);
          const image: ImageBitmap = await loadImage(url);
          this.loadAssetImage(assetInfo, image);
        } catch (e) {
          console.error(`Failed to load asset ${assetInfo.src}:`, e);
        }
        return;
      },
    );
    await Promise.all(promises);
  }

  /** Cuts every image of the group into its cells: `<label>_<DIR>`. */
  private loadAssetImage(
    assetInfo: TypeAssetGroupConfig,
    sourceImg: ImageBitmap,
  ): void {
    const { w, h } = assetCellSize(assetInfo);

    const cutImage = (col: number, row: number) => {
      const destCanvas = new OffscreenCanvas(ASSET_CELL_W, ASSET_CELL_H);
      const ctx = destCanvas.getContext("2d", { willReadFrequently: true });
      if (ctx == null) return destCanvas;
      ctx.drawImage(sourceImg, w * col, h * row, w, h, 0, 0, w, h);
      return destCanvas;
    };

    assetInfo.images.forEach((info: TypeAssetImageConfig, idx: number) => {
      for (const cell of assetImageCells(assetInfo.imgType, info, idx)) {
        const label = `${info.label}_${cell.dir}`;
        this.assetTree[label] = {
          "group": assetInfo.group,
          "label": label,
          "cimage": cutImage(cell.col, cell.row),
        };
      }
    });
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
      // return this.assetTree[keyParent].cimage;
    }
  }
}
