/** A growing building as tiles to draw, x and y from its start tile (as `villageLayout`, not centred). Pure. */
import type { GrowCell } from "../../../game/growTypes.ts";
import { layerTintOf, rotated, tintedAssets } from "../place.ts";
import type { BuildingConfig } from "../types.ts";
import { type LayoutTile, solidOf, type VillageItem } from "../villageLayout.ts";

/** Open ground of the building: the court. It is kept even bare (the page lays earth under it). */
const COURT = "YardIn";
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** One court tile of its edge in this many holds its things; the middle stays free to walk. */
const PROPS_IN = 3;

/** `closed` is drawn over `grown` (it only adds tiles). `cfg`: the one `grow` was given. */
export function layoutOf(cfg: BuildingConfig, names: readonly string[], grown: readonly GrowCell[], closed: readonly GrowCell[] = []): LayoutTile[] {
  const defs = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name, t]));
  const cells = new Map([...grown, ...closed].map((c) => [`${c[0]},${c[1]}`, c]));
  const out: LayoutTile[] = [];
  const defAt = (x: number, y: number) => {
    const c = cells.get(`${x},${y}`);
    return c && { def: defs.get(names[c[2]]), turn: c[3] };
  };
  /** The things of a court tile: along the edge, here and there, never before a door. */
  const furnished = (x: number, y: number) => {
    const around = SIDES.map(([dx, dy]) => defAt(x + dx, y + dy));
    const door = around.some((n, side) => n?.def?.face[(side + 2 - n.turn + 4) % 4]?.includes("outD"));
    return !door && around.some((n) => n?.def?.name !== COURT) && ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 3) % PROPS_IN === 0;
  };
  for (const [x, y, name, turn, variant] of cells.values()) {
    const def = defs.get(names[name]);
    if (!def) continue;
    const items: VillageItem[] = tintedAssets(def.variants?.[variant]?.assets ?? [], layerTintOf(cfg, def))
      .map((a) => rotated(a, turn))
      .filter((a) => a.key)
      .map((a) => ({ key: a.key, up: a.h ?? 0, ox: a.off?.x ?? 0, oy: a.off?.y ?? 0 }))
      .sort((a, b) => a.up - b.up);
    if (def.name === COURT) out.push({ x, y, items: furnished(x, y) ? items : [], solid: null });
    else if (items.length) out.push({ x, y, items, solid: solidOf(items) });
  }
  return out;
}
