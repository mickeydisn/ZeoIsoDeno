import { terrainTools } from "@iso-game/tools/tiles/terrainTools.ts";
import { colorTools } from "@iso-game/tools/tiles/colorTools.ts";
import { assetTools } from "@iso-game/tools/tiles/assetTools.ts";
import { structureTools } from "@iso-game/tools/building/structureTools.ts";
import { potionTools } from "@iso-game/tools/potions/potionTool.ts";
import { layerTools } from "@iso-game/tools/tiles/layerTools.ts";
import { AnyTool } from "@iso-game/tools/type.ts";

/** Every tool of the game. The ToolService indexes it (keys must be unique). */
export const TOOLS: readonly AnyTool[] = [
  ...layerTools,
  ...terrainTools,
  ...colorTools,
  ...assetTools,
  ...structureTools,
  ...potionTools,
];
