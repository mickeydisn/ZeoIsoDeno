import { TypeAssetGroupConfig } from "../../assetOptiConfig.ts";

export const asset_ItemsBlob: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/items-single-2/ItemBlob.png",
  "mgroup": "_2xItems",
  "group": "ItemsBlob",
  "images": [...new Array(20)].map((_, idx) => {
    return {
      "top": idx * 224,
      "label": "ItemsBlob_" + String(idx).padStart(3, "0"),
    };
  }),
  "imgHeight": 224,
  "imgWidth": 192,
};

export const asset_ItemsCube: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/items-single-2/ItemCube.png",
  "mgroup": "_2xItems",
  "group": "ItemsCube",
  "images": [...new Array(20)].map((_, idx) => {
    return {
      "top": idx * 224,
      "label": "ItemsCube_" + String(idx).padStart(3, "0"),
    };
  }),
  "imgHeight": 224,
  "imgWidth": 192,
};

export const asset_ItemsPilar: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/items-single-2/ItemPilar.png",
  "mgroup": "_2xItems",
  "group": "ItemsPilar",
  "images": [...new Array(20)].map((_, idx) => {
    return {
      "top": idx * 224,
      "label": "ItemsPilar_" + String(idx).padStart(3, "0"),
    };
  }),
  "imgHeight": 224,
  "imgWidth": 192,
};
