/** Where the flat map looks: the tile in the middle of the view and the px of a tile. Pure. */
import type { Bounds } from "../world/model.ts";

export const PPT_MIN = 0.12, PPT_MAX = 96;

export interface Camera {
  x: number;
  y: number;
  ppt: number;
}

export interface Size {
  w: number;
  h: number;
}

export const clampPpt = (ppt: number): number => Math.max(PPT_MIN, Math.min(PPT_MAX, ppt));

export const toScreen = (c: Camera, size: Size, x: number, y: number) => ({ x: (x - c.x) * c.ppt + size.w / 2, y: (y - c.y) * c.ppt + size.h / 2 });

export const toWorld = (c: Camera, size: Size, sx: number, sy: number) => ({ x: (sx - size.w / 2) / c.ppt + c.x, y: (sy - size.h / 2) / c.ppt + c.y });

/** Zooms by `factor`, the tile under (sx, sy) staying there. */
export function zoomAt(c: Camera, size: Size, sx: number, sy: number, factor: number): Camera {
  const at = toWorld(c, size, sx, sy), ppt = clampPpt(c.ppt * factor);
  return { x: at.x - (sx - size.w / 2) / ppt, y: at.y - (sy - size.h / 2) / ppt, ppt };
}

export function fit(b: Bounds, size: Size, most = 24): Camera {
  const ppt = Math.min(size.w / (b.x1 - b.x0), size.h / (b.y1 - b.y0), most);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, ppt: clampPpt(ppt) };
}
