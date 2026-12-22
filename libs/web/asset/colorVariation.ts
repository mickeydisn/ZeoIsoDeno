/**
 * A picture with the colour filter of an asset, for the tools' previews: the
 * pixels are the engine's (applySufixFilter), as in the game.
 */
import type { CanvaEffectConf } from "@iso-engine/asset/assetFilter.ts";
import { applySufixFilter } from "@iso-engine/asset/sufix.ts";

/** The colour variation of `source` (null: nothing to change). */
export function colorVariation(source: OffscreenCanvas, filter: CanvaEffectConf): OffscreenCanvas | null {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, source.width, source.height);
  if (!applySufixFilter(imageData.data, filter)) return null;
  const out = new OffscreenCanvas(source.width, source.height);
  const outCtx = out.getContext("2d");
  if (!outCtx) return null;
  outCtx.putImageData(imageData, 0, 0);
  return out;
}
