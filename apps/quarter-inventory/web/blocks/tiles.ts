/** The tiles of a building config, read by kind. */
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { SIGN } from "@iso-engine/generator/building/grow/blocks.ts";
import type { SiteKind } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";

export const allTiles = (cfg: BuildingConfig) => [...new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t])).values()];
/** The tiles of one kind of a family: `<Kind>Lone0…`, `<Kind>A`, `<Kind>Single`. */
export const familyTiles = (cfg: BuildingConfig, target: string) => {
  const re = new RegExp(`^${cap(target)}(Lone|End|Line|Turn|Fork|Head|Tail|Door|Bend|Notch|[ABC]|Single)?\\d*$`);
  return allTiles(cfg).map((t) => t.name!).filter((n) => re.test(n));
};
/** The layers of one kind laid tile by tile: its looks, their roofs and signs; the court is the layer "FP". */
export function layersOf(target: string): Set<string> {
  return new Set([target, `${target}Top`, `${target}${SIGN}`]);
}
export const layerTiles = (cfg: BuildingConfig, layers: ReadonlySet<string>) => allTiles(cfg).filter((t) => layers.has(tileLayer(t))).map((t) => t.name!);

export const kindOf = (cfg: BuildingConfig, target: string): SiteKind | undefined => familyOf(cfg)?.family.kinds[target];
