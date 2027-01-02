/** The tiles a building in hand takes. Pure. */
import type { Point } from "@iso-engine/game/types.ts";
import type { SceneModels } from "../world/scene.ts";

/** The tiles of a model whose north-west tile is (x, y). */
export function tilesOf(models: SceneModels, model: string, at: Point): Point[] {
  const { w, h } = models.size(model), out: Point[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push({ x: at.x + i, y: at.y + j });
  return out;
}

/** The tiles it takes when the mouse is at the point `at`: centred on it. */
export function tilesAround(models: SceneModels, model: string, at: Point): Point[] {
  const { w, h } = models.size(model);
  return tilesOf(models, model, { x: Math.round(at.x - w / 2), y: Math.round(at.y - h / 2) });
}
