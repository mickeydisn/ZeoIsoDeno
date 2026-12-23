/** The zoom levels: each button redraws the map at another scale. */
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { MenuTab } from "../head/types.ts";

/** id, icon, tooltip, grid size, tile scale, tiles per cell. */
const ZOOMS: [string, string, string, number, number, number][] = [
  ["player_1", "🧍", "Close 1", 30, 2.5, 1],
  ["player_2", "🧍", "Close 2", 30, 2, 1],
  ["player_3", "🧍", "Close 3", 30, 1.6, 1],
  ["ground_1", "🧚🏻‍♀️", "Near 1", 30, 1.2, 1],
  ["ground_2", "🧚🏻‍♀️", "Near 2", 40, 0.9, 1],
  ["ground_3", "🧚🏻‍♀️", "Near 3", 50, 0.7, 1],
  ["plane_1", "✈️", "Far 1", 60, 0.6, 1],
  ["plane_2", "✈️", "Far 2", 80, 0.5, 1],
  ["plane_3", "✈️", "Far 3", 100, 0.3, 1],
  ["rocket_1", "🚀", "Very far 1", 100, 0.35, 2],
  ["rocket_2", "🚀", "Very far 2", 100, 0.35, 4],
  ["rocket_3", "🚀", "Very far 3", 100, 0.35, 8],
  ["rocket_4", "🚀", "Very far 4", 100, 0.35, 16],
  ["space_1", "🛰️", "Space 1", 100, 0.35, 32],
  ["space_2", "🛰️", "Space 2", 100, 0.35, 48],
  ["space_3", "🛰️", "Space 3", 100, 0.35, 64],
  ["space_4", "🛰️", "Space 4", 100, 0.35, 128],
];

export const flyMenuTab = (gameWorker: Worker): MenuTab => ({
  id: "fly",
  icon: "🗺️",
  label: "Zoom",
  sub: ZOOMS.map(([id, icon, label, mapGridSize, mapGridTileScale, mapGridMod]) => ({
    id,
    icon,
    label,
    callback_select: () => gameWorker.postMessage(msgToWorker.initCanvasMap({ mapConf: { mapGridSize, mapGridTileScale, mapGridMod } })),
  })),
});
