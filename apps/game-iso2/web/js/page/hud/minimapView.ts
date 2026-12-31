/** Drawing of the minimap (pure of the worker: it takes the colours and a 2D context). */
import type { Minimap } from "@iso-game/protocol/index.ts";

export const CELL_PX = 4;

export function drawMinimap(ctx: CanvasRenderingContext2D, map: Minimap): void {
  const px = map.size * CELL_PX;
  ctx.fillStyle = "#222";
  ctx.fillRect(0, 0, px, px);
  map.cells.forEach((colour, i) => {
    if (colour < 0) return;
    ctx.fillStyle = `#${colour.toString(16).padStart(6, "0")}`;
    ctx.fillRect((i % map.size) * CELL_PX, Math.floor(i / map.size) * CELL_PX, CELL_PX, CELL_PX);
  });
  ctx.fillStyle = "#ffd700";
  for (const i of map.citizens) ctx.fillRect((i % map.size) * CELL_PX, Math.floor(i / map.size) * CELL_PX, CELL_PX, CELL_PX);
  // the player, in the middle
  const c = px / 2;
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#c22";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, CELL_PX, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** The world tile of a point of the canvas (in canvas pixels). */
export function tileAtPoint(map: Minimap, px: number, py: number): { x: number; y: number } {
  const radius = (map.size - 1) / 2;
  const col = Math.floor(px / CELL_PX), row = Math.floor(py / CELL_PX);
  return { x: map.x + (col - radius) * map.step, y: map.y + (radius - row) * map.step };
}
