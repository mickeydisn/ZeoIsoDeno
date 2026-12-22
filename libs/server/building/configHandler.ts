/** How the store checks and formats the building domains. */
import { checkBuilding, checkGraph, checkKit2d, formatBuilding, formatGraph, formatKit2d } from "@iso-engine/generator/building/assemble/conf.ts";
import { checkedBy } from "../config/handler.ts";

export const BUILDING_HANDLERS = {
  "generator-building-graph": checkedBy(checkGraph, formatGraph, ["default"]),
  "asset-building-kit": checkedBy(checkKit2d, formatKit2d),
  "building-config": checkedBy(checkBuilding, formatBuilding, ["default"]),
};
