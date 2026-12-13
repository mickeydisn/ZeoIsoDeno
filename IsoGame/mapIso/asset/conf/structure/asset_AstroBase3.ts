import { TypeAssetGroupConfig } from "../../assetOptiConfig.ts";
import { list_to_asset } from "../../assetUtils.ts";

const imgList = (label: string, n: number) =>
  [...new Array(n)].map((_, idx) => {
    return {
      "top": idx * 224,
      "label": label + "_" + String(idx).padStart(3, "0"),
    };
  });

// RoofCorner
export const asset_Base_RoofCorner: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/RoofCorner.png",
  "mgroup": "_Base_",
  "group": "_Base_RoofCorner",
  "images": imgList("RoofCorner", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// RoofSlop
export const asset_Base_RoofSlop: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/RoofSlop.png",
  "mgroup": "_Base_",
  "group": "_Base_RoofSlop",
  "images": imgList("RoofSlop", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// TunnelCorner
export const asset_Base_TunnelCorner: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/TunnelCorner.png",
  "mgroup": "_Base_",
  "group": "_Base_TunnelCorner",
  "images": imgList("TunnelCorner", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// TunnelDoor
export const asset_Base_TunnelDoor: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/TunnelDoor.png",
  "mgroup": "_Base_",
  "group": "_Base_TunnelDoor",
  "images": imgList("TunnelDoor", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// TunnelPath
export const asset_Base_TunnelPath: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/TunnelPath.png",
  "mgroup": "_Base_",
  "group": "_Base_TunnelPath",
  "images": imgList("TunnelPath", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// TunnelTJoin
export const asset_Base_TunnelTJoin: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/TunnelTJoin.png",
  "mgroup": "_Base_",
  "group": "_Base_TunnelTJoin",
  "images": imgList("TunnelTJoin", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// TunnelXJoin
export const asset_Base_TunnelXJoin: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/TunnelXJoin.png",
  "mgroup": "_Base_",
  "group": "_Base_TunnelXJoin",
  "images": imgList("TunnelXJoin", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// Wall
export const asset_Base_Wall: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/Wall.png",
  "mgroup": "_Base_",
  "group": "_Base_Wall",
  "images": imgList("Wall", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// WallCube
export const asset_Base_WallCube: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/WallCube.png",
  "mgroup": "_Base_",
  "group": "_Base_WallCube",
  "images": imgList("WallCube", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// WallDoor
export const asset_Base_WallDoor: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/WallDoor.png",
  "mgroup": "_Base_",
  "group": "_Base_WallDoor",
  "images": imgList("WallDoor", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// RoofInnerCorner
export const asset_Base_RoofInnerCorner: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/RoofInnerCorner.png",
  "mgroup": "_Base_",
  "group": "_Base_RoofInnerCorner",
  "images": imgList("RoofInnerCorner", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// WallCorner
export const asset_Base_WallCorner: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/WallCorner.png",
  "mgroup": "_Base_",
  "group": "_Base_WallCorner",
  "images": imgList("WallCorner", 20),
  "imgHeight": 224,
  "imgWidth": 192,
};

// Fences
export const asset_Base_Fences: TypeAssetGroupConfig = {
  "src": "./img/asset-opti/astrobase/Fences.png",
  "mgroup": "_Base_",
  "group": "_Base_Fences",
  "images": imgList("Fences", 30),
  "imgHeight": 224,
  "imgWidth": 192,
};
