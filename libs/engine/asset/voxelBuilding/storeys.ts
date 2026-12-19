/**
 * Storeys "auto": the height of a tile read from its 2D drawing (the variants
 * of generator-building): the level of its roof, else the top wall + 1. A tile
 * that draws nothing in 2D, or inside the building (no outside side: its roof
 * must meet the walls' around it), takes the highest of its layer.
 */
import type { TileDef } from "../../generator/building/types.ts";
import { isOuter, sideKind } from "./edges.ts";

/** The storeys a tile's 2D drawing shows, or undefined when it draws no roof and no wall. */
export function drawnStoreys(def: TileDef): number | undefined {
  let roof = -1, wall = -1;
  for (const v of def.variants ?? []) {
    if (!v.weight) continue;
    for (const a of v.assets) {
      const h = a.h ?? 0;
      if (/roof/i.test(a.key)) roof = Math.max(roof, h);
      else if (/wall/i.test(a.key)) wall = Math.max(wall, h);
    }
  }
  if (roof > 0) return roof;
  if (wall >= 0) return wall + 1;
  return undefined;
}

/** The storeys of `def`: its own drawing's, else the highest of its layer in `tiles`, else undefined (the kit's). */
export function autoStoreys(def: TileDef, tiles: TileDef[]): number | undefined {
  const inside = !def.face.some((e) => isOuter(sideKind(e)));
  const own = inside ? undefined : drawnStoreys(def);
  if (own !== undefined) return own;
  let best: number | undefined;
  for (const t of tiles) {
    if (t.layer !== def.layer) continue;
    const s = drawnStoreys(t);
    if (s !== undefined && (best === undefined || s > best)) best = s;
  }
  return best;
}
