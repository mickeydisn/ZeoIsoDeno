/** A growing building as tiles to draw, x and y from its start tile (as `villageLayout`, not centred). Pure. */
import type { GrowCell } from "../../../game/growTypes.ts";
import { layerTintOf, rotated, tintedAssets } from "../place.ts";
import type { BuildingConfig } from "../types.ts";
import { type LayoutTile, solidOf, type VillageItem } from "../villageLayout.ts";

/** `closed` is drawn over `grown` (it only adds tiles). `cfg`: the one `grow` was given. */
export function layoutOf(cfg: BuildingConfig, names: readonly string[], grown: readonly GrowCell[], closed: readonly GrowCell[] = []): LayoutTile[] {
  const defs = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name, t]));
  const cells = new Map([...grown, ...closed].map((c) => [`${c[0]},${c[1]}`, c]));
  const out: LayoutTile[] = [];
  for (const [x, y, name, turn, variant] of cells.values()) {
    const def = defs.get(names[name]);
    if (!def) continue;
    const items: VillageItem[] = tintedAssets(def.variants?.[variant]?.assets ?? [], layerTintOf(cfg, def))
      .map((a) => rotated(a, turn))
      .filter((a) => a.key)
      .map((a) => ({ key: a.key, up: a.h ?? 0, ox: a.off?.x ?? 0, oy: a.off?.y ?? 0 }))
      .sort((a, b) => a.up - b.up);
    if (items.length) out.push({ x, y, items, solid: solidOf(items) });
  }
  return out;
}
