/**
 * The stable text of a building config file (iso-config/generator-building/<name>.json):
 * JSON indented by 2, the tile keys in a fixed order (layout first, then the drawing:
 * `pick`, `variants`, `rgb`, `rgbT`), each variant `{ weight, name, assets }`, and **one
 * asset per line** `{ key, keyR, h, sufix, off }`. Unknown keys are kept, after the known
 * ones. Saving an unchanged config writes the same bytes.
 */

const TILE_KEYS = [
  "face", "weight", "allowMove", "isFrise", "color", "empty", "functions", "layer", "name",
  "pick", "variants", "rgb", "rgbT",
];
const VARIANT_KEYS = ["weight", "name", "assets"];
const ASSET_KEYS = ["key", "keyR", "h", "sufix", "off"];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** `o` with `keys` first, in that order, then its other keys. */
function ordered(o: Obj, keys: readonly string[]): Obj {
  const out: Obj = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  for (const k of Object.keys(o)) if (!(k in out) && o[k] !== undefined) out[k] = o[k];
  return out;
}

/** One-line JSON: `{ "key": "wallBlock", "keyR": 0 }`. */
function inline(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inline).join(", ")}]`;
  if (isObj(v)) return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ")} }`;
  return JSON.stringify(v) ?? "null";
}

const TOKEN = (i: number) => `@@tile-asset-${i}@@`;

/** The file text of a building config (any JSON object; tiles found in listFaceKey / startTileOptions). */
export function formatBuildingConfig(config: unknown): string {
  if (!isObj(config)) return JSON.stringify(config, null, 2) + "\n";
  const lines: string[] = [];
  const tile = (t: unknown) => {
    if (!isObj(t)) return t;
    const out = ordered(t, TILE_KEYS);
    if (Array.isArray(out.variants)) {
      out.variants = out.variants.map((v) => {
        if (!isObj(v)) return v;
        const variant = ordered(v, VARIANT_KEYS);
        if (Array.isArray(variant.assets)) {
          variant.assets = variant.assets.map((a) => {
            if (!isObj(a)) return a;
            lines.push(inline(ordered(a, ASSET_KEYS)));
            return TOKEN(lines.length - 1);
          });
        }
        return variant;
      });
    }
    return out;
  };
  const value: Obj = { ...config };
  for (const list of ["startTileOptions", "listFaceKey"]) {
    if (Array.isArray(value[list])) value[list] = (value[list] as unknown[]).map(tile);
  }
  return JSON.stringify(value, null, 2).replace(/"@@tile-asset-(\d+)@@"/g, (_, i) => lines[+i]) + "\n";
}
