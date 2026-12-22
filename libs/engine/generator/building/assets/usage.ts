/**
 * The link between the buildings and the Asset Manager, both ways:
 * which asset labels each building draws, tile by tile and variant by variant,
 * and for each label, the buildings that draw it.
 *
 * Read by the config graph (`@iso-engine/registry/configGraph.ts`), the pipeline's
 * check of the buildings, the Asset Manager ("Used by") and the Building Asset Editor.
 * Works on raw config values (as read from the files): never throws on a bad shape.
 */
import { assetLabelsOf, itemAsset } from "../../../asset/assetLabel.ts";

/** One asset of one variant of one tile type of a building. */
export interface AssetUse {
  /** The Asset Manager label (`wallBlock`). */
  label: string;
  /** The building config's name (file name). */
  building: string;
  /** The tile type's name. */
  tile: string;
  layer: string;
  /** Index of the variant in the tile's `variants`. */
  variant: number;
  /** Index of the asset in the variant's stack. */
  index: number;
}

type Obj = Record<string, unknown>;
export const asObj = (v: unknown): Obj => (v && typeof v === "object" ? v as Obj : {});
export const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Every asset use of building config `config` (named `name`), in file order (start tiles first). */
export function buildingAssetUses(name: string, config: unknown): AssetUse[] {
  const cfg = asObj(config);
  const out: AssetUse[] = [];
  for (const t of [...asList(cfg.startTileOptions), ...asList(cfg.listFaceKey)]) {
    const tile = asObj(t);
    asList(tile.variants).forEach((v, variant) => {
      asList(asObj(v).assets).forEach((a, index) => {
        const key = asObj(a).key;
        if (typeof key !== "string" || !key) return;
        out.push({
          label: itemAsset(key),
          building: name,
          tile: String(tile.name ?? ""),
          layer: String(tile.layer ?? ""),
          variant,
          index,
        });
      });
    });
  }
  return out;
}

/** The labels a building draws (each once). */
export const buildingLabels = (config: unknown): Set<string> =>
  new Set(buildingAssetUses("", config).map((u) => u.label));

/** For each label, every use of it among `buildings` (name -> config value). */
export function assetUsage(buildings: Iterable<{ name: string; value: unknown }>): Map<string, AssetUse[]> {
  const out = new Map<string, AssetUse[]>();
  for (const b of buildings) {
    for (const use of buildingAssetUses(b.name, b.value)) {
      const list = out.get(use.label);
      if (list) list.push(use);
      else out.set(use.label, [use]);
    }
  }
  return out;
}

/** For each label of Asset Manager config `assetValue`: its uses among `buildings` (labels nobody uses: []). */
export function assetConfigUsage(
  assetValue: unknown,
  buildings: Iterable<{ name: string; value: unknown }>,
): Record<string, AssetUse[]> {
  const usage = assetUsage(buildings);
  return Object.fromEntries(assetLabelsOf(assetValue).map((l) => [l, usage.get(l) ?? []]));
}

/** What building `config` reads: for each Asset Manager config, the labels it uses there; and the labels found nowhere. */
export function buildingAssetConfigs(
  config: unknown,
  assets: Iterable<{ name: string; value: unknown }>,
): { configs: { name: string; labels: string[] }[]; unknown: string[] } {
  const labels = buildingLabels(config);
  const found = new Set<string>();
  const configs: { name: string; labels: string[] }[] = [];
  for (const a of assets) {
    const used = assetLabelsOf(a.value).filter((l) => labels.has(l));
    used.forEach((l) => found.add(l));
    if (used.length) configs.push({ name: a.name, labels: [...new Set(used)] });
  }
  return { configs, unknown: [...labels].filter((l) => !found.has(l)) };
}

/** "house_a (T12, T24), manor_a (T3)": the buildings and tile types of `uses`. */
export function describeUses(uses: readonly AssetUse[]): string {
  const by = new Map<string, Set<string>>();
  for (const u of uses) (by.get(u.building) ?? by.set(u.building, new Set()).get(u.building)!).add(u.tile);
  return [...by].map(([b, tiles]) => `${b} (${[...tiles].join(", ")})`).join(", ");
}

/** The Building Asset Editor's deep link of a use: `#<building>/<tile>/<variant>`. */
export const useHash = (u: Pick<AssetUse, "building" | "tile" | "variant">): string =>
  `#${encodeURIComponent(u.building)}/${encodeURIComponent(u.tile)}/${u.variant}`;
