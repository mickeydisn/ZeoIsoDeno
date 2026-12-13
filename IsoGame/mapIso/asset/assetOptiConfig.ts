import { asset_AstroBase } from "./conf/structure/asset_AstroBase.ts";
import { asset_AstroPlatform } from "./conf/items/asset_AstroPlatform.ts";
import { asset_AstroRocket } from "./conf/items/asset_AstroRocket.ts";
import { asset_ItemGrave } from "./conf/items/asset_ItemGrave.ts";
import { asset_ItemOther } from "./conf/items/asset_ItemOther.ts";
import { asset_ItemPilar } from "./conf/items/asset_ItemPilar.ts";
import { asset_ItemTech } from "./conf/items/asset_ItemTech.ts";
import { asset_NatureFlower } from "./conf/environement/asset_NatureFlower.ts";
import { asset_NatureRock } from "./conf/environement/asset_NatureRock.ts";
import { asset_NatureTree } from "./conf/environement/asset_NatureTree.ts";
import { asset_Town1 } from "./conf/structure/asset_Town1.ts";
import { asset_Town2 } from "./conf/structure/asset_Town2.ts";
import { asset_Train } from "./conf/items/asset_Train.ts";
import { asset_persoUserAstro } from "./conf/perso/asset_UserAstro.ts";
import { asset_Wall } from "./conf/structure/asset_Wall.ts";
import { asset_Grok5 } from "./conf/items-single/grok_a.ts";
import { asset_persoCity } from "./conf/perso/perso_city.ts";
import { asset_persoKenny } from "./conf/perso/perso_kenny.ts";
import { asset_fences } from "@iso-game/mapIso/asset/conf/structure/asset_fences.ts";
import { asset_Gemini_Arme } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_arme.ts";
import { asset_Gemini_Drone } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_drone.ts";
import { asset_Gemini_ItemOther } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_items_other.ts";
import { asset_Gemini_Item } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_items.ts";
import { asset_Gemini_Box } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_box.ts";
import { asset_Gemini_Organic } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini_organic.ts";
import { asset_Gemini2_G2_1 } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini2_G2.ts";
import { asset_Gemini2_G3_1 } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini2_G3.ts";
import { asset_Gemini2_G4_1 } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini2_G4.ts";
import { asset_Gemini2_G5_1 } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini2_G5.ts";
import { asset_Gemini2_G6_1 } from "@iso-game/mapIso/asset/conf/items-single/asset_gemini2_G6.ts";
import {
  asset_ItemsBlob,
  asset_ItemsCube,
  asset_ItemsPilar,
} from "@iso-game/mapIso/asset/conf/items-single-2/asset_items-blob.ts";
import {
  asset_Base_Fences,
  asset_Base_RoofCorner,
  asset_Base_RoofInnerCorner,
  asset_Base_RoofSlop,
  asset_Base_TunnelCorner,
  asset_Base_TunnelDoor,
  asset_Base_TunnelPath,
  asset_Base_TunnelTJoin,
  asset_Base_TunnelXJoin,
  asset_Base_Wall,
  asset_Base_WallCorner,
  asset_Base_WallCube,
  asset_Base_WallDoor,
} from "./conf/structure/asset_AstroBase3.ts";

export type TypeAssetImageConfig = {
  label: string;
  top?: number;
  "8axes"?: boolean;
};
export type TypeAssetGroupConfig = {
  src: string;
  mgroup: string;
  group: string;
  images: TypeAssetImageConfig[];
  imgHeight: number;
  imgWidth: number;
  imgType?: string;
  scall?: boolean;
};

export const assetOptiConfig: TypeAssetGroupConfig[] = [
  // ---------------
  // environement
  asset_NatureTree,
  asset_NatureFlower,
  asset_NatureRock,
  // ---------------
  // structure
  asset_AstroBase,
  asset_Town1,
  asset_Town2,
  asset_Wall,
  asset_fences,
  // ---------------
  // asset_AstroBase3,
  asset_Base_Fences,
  asset_Base_TunnelPath,
  asset_Base_TunnelDoor,
  asset_Base_TunnelCorner,
  asset_Base_TunnelTJoin,
  asset_Base_TunnelXJoin,
  asset_Base_Wall,
  asset_Base_WallDoor,
  asset_Base_WallCorner,
  asset_Base_WallCube,
  asset_Base_RoofSlop,
  asset_Base_RoofInnerCorner,
  asset_Base_RoofCorner,
  // ---------------
  // asset_item-single-2,
  asset_ItemsBlob,
  asset_ItemsCube,
  asset_ItemsPilar,
  // ---------------
  // items
  asset_ItemTech,
  asset_ItemPilar,
  asset_ItemOther,
  asset_ItemGrave,
  asset_AstroPlatform,
  asset_Train,
  asset_AstroRocket,
  // ---------------
  // items-single
  asset_Grok5,
  asset_Gemini_Arme,
  asset_Gemini_Box,
  asset_Gemini_Drone,
  asset_Gemini_Item,
  asset_Gemini_ItemOther,
  asset_Gemini_Organic,
  asset_Gemini2_G2_1,
  asset_Gemini2_G3_1,
  asset_Gemini2_G4_1,
  asset_Gemini2_G5_1,
  asset_Gemini2_G6_1,
];

export const assetPersoConfig: TypeAssetGroupConfig[] = [
  // ---------------
  // perso
  // ----------- 8 axes
  asset_persoUserAstro,
  asset_persoKenny,
  asset_persoCity,
];
