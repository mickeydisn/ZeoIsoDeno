import type { IconName } from "../../../../../../../libs/web/gameUi/kit/icons.ts";
import type { MenuTab, SubTool } from "../head/types.ts";

/** A brush tool of the terrain: its button id, icon, engine tool and tooltip. */
const tool = (id: string, svg: IconName, short: string, label: string, toolId = id): SubTool => ({ id, icon: { svg }, short, label, toolId, usesBrushSize: true });

export const terrainMenuTab = (): MenuTab => ({
  id: "terrain",
  icon: { svg: "hill" },
  label: "Terrain",
  sub: [
    tool("raise_terrain", "raise", "Monter", "Monter le sol"),
    tool("lower_terrain", "lower", "Creuser", "Creuser le sol"),
    tool("byStep", "steps", "Marches", "Mettre le sol en marches", "lvlByStep"),
    tool("flatten", "flat", "Aplatir", "Aplatir le sol"),
    tool("smooth", "smooth", "Adoucir", "Adoucir les pentes"),
    tool("plateau", "plateau", "Plateau", "Plateau (deux clics)"),
    tool("frise_layer", "snow", "Figer", "Figer des cases : elles ne changent plus"),
    tool("unfrise_layer", "sun", "Libérer", "Libérer les cases figées"),
    tool("block_layer", "lock", "Bloquer", "Bloquer des cases : on n'y marche plus"),
    tool("unblock_layer", "unlock", "Débloquer", "Débloquer des cases"),
  ],
  params: [{ id: "brushSize", label: "Taille du pinceau", type: "range", min: 1, max: 21, step: 1, default: 1 }],
});
