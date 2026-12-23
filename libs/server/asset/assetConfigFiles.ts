/**
 * Server side (Deno) of the asset configs: the JSON files of iso-config/asset-manager/,
 * one per asset group (one PNG sheet of ASSET_DIRECTORY_PATH).
 *
 *   GET ASSET_CONFIG_URL -> every config, sorted by mgroup then group
 *
 * Used by webServer.ts (for the game) and apps/asset-manager (which
 * also edits the files).
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import {
  ASSET_CONF_DIR,
  ASSET_CONF_NAME,
  ASSET_CONFIG_URL,
  ASSET_DIRECTORY_PATH,
} from "@iso-engine/config/paths.ts";
import {
  isAssetFolderSrc,
  type TypeAssetGroupConfig,
} from "@iso-engine/asset/sheetConfig.ts";

/** The repository root (absolute, no trailing slash). */
export const REPO_ROOT = decodeURIComponent(
  new URL("../../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
)
  .replace(/\/$/, "");
/** Absolute path of iso-config/asset-manager. */
export const ASSET_CONF_ABS = `${REPO_ROOT}/${ASSET_CONF_DIR}`;
/** Absolute path of the asset PNG folder. */
export const ASSET_IMG_ABS = `${REPO_ROOT}/${ASSET_DIRECTORY_PATH}`;

/** Absolute path of a config file; null if the name is not valid. */
export const assetConfPath = (name: string): string | null =>
  ASSET_CONF_NAME.test(name) ? `${ASSET_CONF_ABS}/${name}.json` : null;

/** Names (no .json) of the config files. */
export async function listAssetConfNames(): Promise<string[]> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(ASSET_CONF_ABS)) {
      if (e.isFile && e.name.endsWith(".json")) names.push(e.name.slice(0, -5));
    }
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return names.sort();
}

export type AssetConfFile = { name: string; config: TypeAssetGroupConfig };

/** Every config file, parsed. A file that does not parse is logged and skipped. */
export async function readAssetConfFiles(): Promise<AssetConfFile[]> {
  const files: AssetConfFile[] = [];
  for (const name of await listAssetConfNames()) {
    try {
      const config = JSON.parse(
        await Deno.readTextFile(`${ASSET_CONF_ABS}/${name}.json`),
      );
      files.push({ name, config });
    } catch (e) {
      console.error(`${ASSET_CONF_DIR}/${name}.json:`, (e as Error).message);
    }
  }
  return files.sort((a, b) =>
    (a.config.mgroup ?? "").localeCompare(b.config.mgroup ?? "") ||
    (a.config.group ?? a.name).localeCompare(b.config.group ?? b.name)
  );
}

/**
 * Problems of a config about to be saved as `<name>.json` (empty: valid).
 * `group` must equal the file name; labels must be unique in the file. A
 * folder group (src not a .png) gives each image its own `file`, once.
 */
export function validateAssetConf(name: string, config: unknown): string[] {
  const c = config as Partial<TypeAssetGroupConfig> | null;
  if (!c || typeof c !== "object" || Array.isArray(c)) {
    return ["not a JSON object"];
  }
  const errors: string[] = [];
  if (c.group !== name) {
    errors.push(`"group" must be "${name}" (the file name)`);
  }
  if (typeof c.mgroup !== "string" || !c.mgroup) {
    errors.push(`"mgroup" is missing`);
  }
  if (typeof c.src !== "string" || !c.src) errors.push(`"src" is missing`);
  else if (c.src.split("/").includes("..")) {
    errors.push(`"src" cannot contain ".."`);
  }
  if (!Array.isArray(c.images)) return [...errors, `"images" must be an array`];
  const labels = new Set<string>();
  const files = new Set<string>();
  const folder = typeof c.src === "string" && isAssetFolderSrc(c.src);
  c.images.forEach((im, i) => {
    if (im?.file !== undefined || folder) {
      const file = im?.file;
      if (!folder) {
        errors.push(`images[${i}]: "file" needs a folder "src", not a .png`);
      } else if (typeof file !== "string" || !/^[^/\\]+\.png$/i.test(file)) {
        errors.push(`images[${i}]: "file" must be a .png of the folder`);
      } else if (files.has(file)) {
        errors.push(`images[${i}]: file "${file}" twice`);
      } else files.add(file);
    }
    if (typeof im?.label !== "string" || !im.label) {
      errors.push(`images[${i}]: no label`);
    } else if (labels.has(im.label)) {
      errors.push(`images[${i}]: label "${im.label}" twice`);
    } else labels.add(im.label);
    if (im?.row !== undefined && !(Number.isInteger(im.row) && im.row >= 0)) {
      errors.push(`images[${i}]: bad row`);
    }
  });
  return errors;
}

/**
 * The file text of a config: known keys first, one image per line (short,
 * readable diffs), images sorted by row (by file in a folder group).
 */
export function formatAssetConf(config: TypeAssetGroupConfig): string {
  const { images, ...rest } = config;
  // Known keys first (in this order), then any other key as it comes.
  const order = [
    "version",
    "group",
    "mgroup",
    "src",
    "imgType",
    "imgWidth",
    "imgHeight",
  ];
  const head: Record<string, unknown> = {};
  for (const key of order) {
    if (key in rest) head[key] = rest[key as keyof typeof rest];
  }
  Object.assign(head, rest);
  const sorted = [...images].sort((a, b) =>
    (a.file ?? "").localeCompare(b.file ?? "", undefined, { numeric: true }) ||
    (a.row ?? 0) - (b.row ?? 0)
  );
  const text = JSON.stringify(head, null, 2).replace(/\n}$/, "");
  const lines = sorted.map((im) => "    " + JSON.stringify(im)).join(",\n");
  return `${text},\n  "images": [${lines ? `\n${lines}\n  ` : ""}]\n}\n`;
}

/** What version 1 of the iso game was made with, kept as it was (iso-config/v1, images in img/asset-opti/v1). */
const v1File = (name: string) => Deno.readTextFile(`${REPO_ROOT}/iso-config/v1/${name}.json`);

/** GET ASSET_CONFIG_URL: the merged configs, for the game's asset loader. */
export const assetConfigRouter = new Router();
assetConfigRouter.get(ASSET_CONFIG_URL, async (ctx) => {
  ctx.response.body = (await readAssetConfFiles()).map((f) => f.config);
});
for (const [url, name] of [["/api/v1/asset-config", "assets"], ["/api/v1/buildings", "buildings"]]) {
  assetConfigRouter.get(url, async (ctx) => {
    ctx.response.type = "json";
    ctx.response.body = await v1File(name);
  });
}
