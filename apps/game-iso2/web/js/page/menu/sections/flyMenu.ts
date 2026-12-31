/** The zoom levels: each button redraws the map at another scale. */
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { IconName } from "../../../../../../../libs/web/gameUi/kit/icons.ts";
import type { MenuTab } from "../head/types.ts";

/** id, icon, tooltip, grid size, tile scale, tiles per cell. */
const ZOOMS: [string, IconName, string, number, number, number][] = [
  ["player_1", "person", "Tout près 1", 30, 2.5, 1],
  ["player_2", "person", "Tout près 2", 30, 2, 1],
  ["player_3", "person", "Tout près 3", 30, 1.6, 1],
  ["ground_1", "bird", "Près 1", 30, 1.2, 1],
  ["ground_2", "bird", "Près 2", 40, 0.9, 1],
  ["ground_3", "bird", "Près 3", 50, 0.7, 1],
  ["plane_1", "plane", "Loin 1", 60, 0.6, 1],
  ["plane_2", "plane", "Loin 2", 80, 0.5, 1],
  ["plane_3", "plane", "Loin 3", 100, 0.3, 1],
  ["rocket_1", "rocket", "Très loin 1", 100, 0.35, 2],
  ["rocket_2", "rocket", "Très loin 2", 100, 0.35, 4],
  ["rocket_3", "rocket", "Très loin 3", 100, 0.35, 8],
  ["rocket_4", "rocket", "Très loin 4", 100, 0.35, 16],
  ["space_1", "satellite", "Espace 1", 100, 0.35, 32],
  ["space_2", "satellite", "Espace 2", 100, 0.35, 48],
  ["space_3", "satellite", "Espace 3", 100, 0.35, 64],
  ["space_4", "satellite", "Espace 4", 100, 0.35, 128],
];

export const flyMenuTab = (gameWorker: Worker): MenuTab => ({
  id: "fly",
  icon: { svg: "map" },
  label: "Zoom",
  sub: ZOOMS.map(([id, icon, label, mapGridSize, mapGridTileScale, mapGridMod]) => ({
    id,
    icon: { svg: icon },
    label,
    callback_select: () => gameWorker.postMessage(msgToWorker.initCanvasMap({ mapConf: { mapGridSize, mapGridTileScale, mapGridMod } })),
  })),
});
