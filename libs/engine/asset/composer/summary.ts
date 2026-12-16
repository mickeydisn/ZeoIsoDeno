/**
 * Row Composer configs as files (pure): the summary the menu lists, and the
 * paths of the config of an img/asset-gen folder. The server reads and
 * writes the files (asset-composer/configFiles.ts).
 */
import { ASSET_DIRECTORY_PATH, ASSET_GEN_DIRECTORY_PATH } from "../../../../iso-config/Constant.ts";
import { cleanRel } from "../../core/path.ts";

/** Joins path parts, skipping empty ones. */
export const joinPath = (...parts: string[]): string => parts.filter(Boolean).join("/");

/** The `folder` of a parsed config, cleaned. */
export const folderOf = (parsed: unknown): string =>
  cleanRel((parsed as { folder?: unknown } | null)?.folder);

/** A config of iso-config/asset-composer/, as the menu lists it. */
export interface ConfigSummary {
  name: string;
  /** Working folder, relative to the repository root. */
  folder: string;
  /** <folder>/<input_path>: where the source sheets are. */
  source: string;
  /** <folder>/<output_path>: where the export goes. */
  target: string;
  /** The groups, their row counts and layouts (their first row's; null when empty). NOT_USED first. */
  groups: { name: string; rows: number; layout: string | null }[];
}

export function summarize(name: string, parsed: unknown): ConfigSummary {
  const raw = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
  const folder = folderOf(raw);
  const sheets = (raw.sheets && typeof raw.sheets === "object" ? raw.sheets : {}) as Record<string, { layout?: unknown }>;
  const layoutOfRow = (row: unknown): string | null => {
    const file = (row as { file?: unknown } | null)?.file;
    if (typeof file !== "string") return null;
    const layout = sheets[file]?.layout;
    return typeof layout === "string" ? layout : "default";
  };
  const groups = (Array.isArray(raw.groups) ? raw.groups : [])
    .map((g: { name?: unknown; rows?: unknown }) => {
      const rows = Array.isArray(g?.rows) ? g.rows : [];
      return { name: String(g?.name ?? ""), rows: rows.length, layout: rows.length ? layoutOfRow(rows[0]) : null };
    })
    .filter((g) => g.name);
  return {
    name,
    folder,
    source: joinPath(folder, cleanRel(raw.input_path)),
    target: joinPath(folder, cleanRel(raw.output_path)),
    groups,
  };
}

/** "a/b/c" and "a/b/d/e" -> ["a/b", "c", "d/e"]. */
function splitCommon(a: string, b: string): [string, string, string] {
  const pa = a.split("/"), pb = b.split("/");
  let n = 0;
  while (n < pa.length - 1 && n < pb.length - 1 && pa[n] === pb[n]) n++;
  return [pa.slice(0, n).join("/"), pa.slice(n).join("/"), pb.slice(n).join("/")];
}

/** folder, input_path and output_path of the config of img/asset-gen/<dir>. */
export function assetPaths(dir: string): { folder: string; input_path: string; output_path: string } {
  const [folder, gen, opti] = splitCommon(cleanRel(ASSET_GEN_DIRECTORY_PATH), cleanRel(ASSET_DIRECTORY_PATH));
  return { folder, input_path: joinPath(gen, dir), output_path: joinPath(opti, dir) };
}
