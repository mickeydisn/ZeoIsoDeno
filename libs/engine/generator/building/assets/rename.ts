/**
 * An Asset Manager label renamed in a 2D kit or a building: every picture of every variant
 * whose key is `from` gets `to` (the rest of the config is kept as it is).
 * Used when the Asset Manager renames a label ("Rename in the buildings too").
 */

/** The config with `from` renamed `to`, and how many pictures changed (0: the same config is returned). */
export function renameAssetLabel<T>(config: T, from: string, to: string): { config: T; count: number } {
  if (!from || from === to) return { config, count: 0 };
  let count = 0;
  const visit = (v: unknown, inAssets: boolean): unknown => {
    if (Array.isArray(v)) return v.map((x) => visit(x, inAssets));
    if (!v || typeof v !== "object") return v;
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, visit(x, k === "assets")]));
    if (inAssets && o.key === from) count++, o.key = to;
    return o;
  };
  const out = visit(config, false) as T;
  return count ? { config: out, count } : { config, count: 0 };
}
