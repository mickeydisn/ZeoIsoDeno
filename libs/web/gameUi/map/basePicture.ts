/// <reference lib="dom" />
/** A flat picture of the known country: land, fog with a soft edge, paths, buildings. */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { isShaped, openTiles } from "./growShape.ts";
import { landPicture } from "./land.ts";
import type { MapData } from "./mapData.ts";

function fogMask(d: MapData, size: number): HTMLCanvasElement {
  const holes = document.createElement("canvas");
  holes.width = holes.height = size;
  const g = holes.getContext("2d")!, k = size / (2 * d.half);
  g.fillStyle = "#14130f";
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "destination-out";
  g.filter = "blur(6px)";
  g.fillStyle = "#000";
  for (const a of d.seen) g.fillRect((a.x - d.home.x + d.half) * k - 1, (a.y - d.home.y + d.half) * k - 1, d.area * k + 2, d.area * k + 2);
  return holes;
}

/** The whole picture (land, paths, buildings, fog), in the square of the map. `landSide`: fewer points of land, quicker. */
export function basePicture(d: MapData, s: GameState, rules: Rules, size = 768, landSide?: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!, k = size / (2 * d.half);
  const px = (x: number) => (x - d.home.x + d.half) * k, py = (y: number) => (y - d.home.y + d.half) * k;
  const land = landPicture(d.home, d.half, landSide);
  g.fillStyle = "#4c5a3a";
  g.fillRect(0, 0, size, size);
  g.imageSmoothingQuality = "high";
  if (land) g.drawImage(land, 0, 0, size, size);
  g.fillStyle = "#d9b77e";
  for (const key of Object.keys(s.paths)) {
    const [x, y] = key.split(",").map(Number);
    g.fillRect(px(x), py(y), Math.max(1, k), Math.max(1, k));
  }
  for (const p of s.placed) {
    if (p.part) continue; // its tiles are its building's
    const open = isShaped(p) ? openTiles(p, rules) : null;
    for (const c of p.cells) {
      g.fillStyle = open?.has(`${c.x},${c.y}`) ? "rgba(246, 227, 189, .5)" : "#f6e3bd";
      g.fillRect(px(c.x), py(c.y), Math.max(2, k), Math.max(2, k));
    }
  }
  g.drawImage(fogMask(d, size), 0, 0);
  return canvas;
}
