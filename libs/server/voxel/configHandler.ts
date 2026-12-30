/** How the store checks and formats the voxel domains. */
import { checkModel, checkSheet, formatModel, formatSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { checkKit, formatKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { checkEdit, formatEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import { checkedBy } from "../config/handler.ts";

export const VOXEL_HANDLERS = {
  "asset-voxel-model": checkedBy(checkModel, formatModel),
  "asset-voxel-env": checkedBy(checkSheet, formatSheet),
  "asset-voxel-building-kit": checkedBy(checkKit, formatKit),
  "asset-voxel-building": checkedBy(checkEdit, formatEdit),
};
