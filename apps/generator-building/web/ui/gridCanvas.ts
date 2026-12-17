/** Draws a GridView on a canvas, and maps clicks back to cells. */
import type {
  BuildingConfig,
  Point,
} from "@iso-engine/generator/building/types.ts";
import type { GridView, ViewCell } from "./gridView.ts";
import type { MapStore } from "@iso-engine/map/store.ts";
import { cellKey } from "@iso-engine/generator/building/generate/faces.ts";
import {
  edgeColor,
  layerColor,
} from "@iso-engine/generator/building/config/colors.ts";

export interface DrawOptions {
  cellSize: number;
  showEdges: boolean;
  blocked: ReadonlySet<string>;
  /** The shared map: when given, each cell shows its tile's colour and asset key. */
  tiles: MapStore | null;
}

const GRID_LINE = "rgba(128,128,128,.18)";
const BLOCKED_EMPTY = "rgba(128,128,128,.5)";
const UNRESOLVED = "rgba(220,40,40,.45)";
const FRISE_OUTLINE = "rgba(255,255,255,.55)";
const START_OUTLINE = "#ffd400";
const CURRENT_OUTLINE = "#2f6fed";
const ERROR_OUTLINE = "#e02020";

/**
 * Draws the view. Returns the grid coordinates of the top-left cell (needed
 * to map clicks), or null when there is nothing to draw.
 */
export function drawGrid(
  canvas: HTMLCanvasElement,
  cfg: BuildingConfig,
  view: GridView | null,
  opts: DrawOptions,
): Point | null {
  if (!view) {
    canvas.width = canvas.height = 10;
    return null;
  }
  const s = opts.cellSize;
  const { x0, y0, x1, y1 } = view.bounds;
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  canvas.width = W * s;
  canvas.height = H * s;
  const c = canvas.getContext("2d")!;
  c.fillStyle = getComputedStyle(document.body).getPropertyValue("--surface") ||
    "#1a1d16";
  c.fillRect(0, 0, W * s, H * s);

  const strip = Math.max(2, s * 0.14);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = (x - x0) * s, py = (y - y0) * s;
      c.strokeStyle = GRID_LINE;
      c.lineWidth = 1;
      c.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);

      const cell = view.cells.get(cellKey(x, y));
      if (!cell) {
        if (opts.blocked.has(cellKey(x, y))) {
          c.fillStyle = BLOCKED_EMPTY;
          c.fillRect(px, py, s, s);
        }
        continue;
      }
      if (opts.tiles && cell.face && !cell.blocked) {
        drawTile(c, opts.tiles, x, y, px, py, s);
      } else drawCell(c, cfg, cell, px, py, s, opts.showEdges ? strip : 0);
    }
  }

  if (view.highlight) {
    const h = view.highlight;
    const px = (h.x - x0) * s, py = (h.y - y0) * s;
    c.strokeStyle = h.error ? ERROR_OUTLINE : CURRENT_OUTLINE;
    c.lineWidth = 3;
    c.strokeRect(px - 1.5, py - 1.5, s + 3, s + 3);
    c.lineWidth = 1;
  }
  return { x: x0, y: y0 };
}

function drawCell(
  c: CanvasRenderingContext2D,
  cfg: BuildingConfig,
  cell: ViewCell,
  px: number,
  py: number,
  s: number,
  strip: number,
): void {
  if (!cell.face) {
    // Open: red, with the number of remaining options.
    c.fillStyle = UNRESOLVED;
    c.fillRect(px, py, s, s);
    c.fillStyle = "#fff";
    c.font = `${s * 0.35}px sans-serif`;
    c.fillText(String(cell.options ?? "?"), px + 3, py + s * 0.6);
    return;
  }

  c.fillStyle = layerColor(cfg, cell.layer);
  c.fillRect(px, py, s, s);

  if (cell.isFrise) {
    c.strokeStyle = FRISE_OUTLINE;
    c.strokeRect(px + 2.5, py + 2.5, s - 5, s - 5);
  }
  if (cell.blocked) drawCross(c, px, py, s);
  if (cell.type === "Start") {
    c.strokeStyle = START_OUTLINE;
    c.lineWidth = 3;
    c.strokeRect(px + 1.5, py + 1.5, s - 3, s - 3);
    c.lineWidth = 1;
  }
  if (strip > 0) {
    cell.face.forEach((label, side) => {
      if (!label) return;
      c.fillStyle = edgeColor(cfg, label);
      if (side === 0) c.fillRect(px + strip, py, s - 2 * strip, strip);
      if (side === 1) {
        c.fillRect(px + s - strip, py + strip, strip, s - 2 * strip);
      }
      if (side === 2) {
        c.fillRect(px + strip, py + s - strip, s - 2 * strip, strip);
      }
      if (side === 3) c.fillRect(px, py + strip, strip, s - 2 * strip);
    });
  }
}

/** One cell as the map sees it: the tile's colour, the key of its first asset. */
function drawTile(
  c: CanvasRenderingContext2D,
  map: MapStore,
  x: number,
  y: number,
  px: number,
  py: number,
  s: number,
): void {
  const tile = map.getTile(x, y);
  const [r, g, b] = tile.color;
  c.fillStyle = `rgb(${r},${g},${b})`;
  c.fillRect(px, py, s, s);
  if (tile.isFrise) {
    c.strokeStyle = FRISE_OUTLINE;
    c.strokeRect(px + 2.5, py + 2.5, s - 5, s - 5);
  }
  const key = tile.items[0]?.key;
  if (key) {
    c.fillStyle = "#fff";
    c.font = `${Math.max(7, s * 0.28)}px sans-serif`;
    c.fillText(key.slice(0, 6), px + 2, py + s * 0.6, s - 4);
  }
}

function drawCross(
  c: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
): void {
  c.strokeStyle = "#fff";
  c.beginPath();
  c.moveTo(px + 3, py + 3);
  c.lineTo(px + s - 3, py + s - 3);
  c.moveTo(px + s - 3, py + 3);
  c.lineTo(px + 3, py + s - 3);
  c.stroke();
}

/** Grid cell under a mouse event. */
export function cellAtEvent(
  canvas: HTMLCanvasElement,
  ev: MouseEvent,
  origin: Point,
  cellSize: number,
): Point {
  const rect = canvas.getBoundingClientRect();
  const scale = canvas.width / rect.width;
  return {
    x: origin.x + Math.floor(((ev.clientX - rect.left) * scale) / cellSize),
    y: origin.y + Math.floor(((ev.clientY - rect.top) * scale) / cellSize),
  };
}
