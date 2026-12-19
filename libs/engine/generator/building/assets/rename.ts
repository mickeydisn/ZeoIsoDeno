/**
 * An Asset Manager label renamed in the buildings: every asset of every variant
 * whose key is `from` gets `to` (the rest of the config is kept as it is).
 * Used when the Asset Manager renames a label ("Rename in the buildings too").
 */
type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? v as Obj : null);

/** The config with `from` renamed `to`, and how many assets changed (0: the same config is returned). */
export function renameAssetLabel<T>(config: T, from: string, to: string): { config: T; count: number } {
  const cfg = asObj(config);
  if (!cfg || !from || from === to) return { config, count: 0 };
  let count = 0;
  const out: Obj = { ...cfg };
  for (const list of ["startTileOptions", "listFaceKey"]) {
    const tiles = cfg[list];
    if (!Array.isArray(tiles)) continue;
    out[list] = tiles.map((t) => {
      const tile = asObj(t);
      if (!tile || !Array.isArray(tile.variants)) return t;
      return {
        ...tile,
        variants: tile.variants.map((v) => {
          const variant = asObj(v);
          if (!variant || !Array.isArray(variant.assets)) return v;
          return {
            ...variant,
            assets: variant.assets.map((a) => {
              const asset = asObj(a);
              if (!asset || asset.key !== from) return a;
              count++;
              return { ...asset, key: to };
            }),
          };
        }),
      };
    });
  }
  return count ? { config: out as T, count } : { config, count: 0 };
}
