/** How the store checks and formats the asset domains. */
import { isObject } from "@iso-engine/core/json.ts";
import { ASSET_CONF_VERSION } from "@iso-engine/config/paths.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { formatConfig as formatSheetConfig, parseConfig as parseSheetConfig, validateConfig as validateSheetConfig } from "@iso-engine/asset/sheet/format.ts";
import { folderOf } from "@iso-engine/asset/composer/summary.ts";
import { cellCount, parseConfig as parseComposerConfig } from "@iso-engine/asset/composer/config.ts";
import { isLayout } from "@iso-engine/asset/composer/layout.ts";
import { formatAssetConf, validateAssetConf } from "./assetConfigFiles.ts";
import { joinErrors, jsonText } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

const sheetEditor: DomainHandler = {
  prepare(name, value) {
    const errors = validateSheetConfig(name, value);
    return errors.length
      ? { error: joinErrors(errors) }
      : { text: formatSheetConfig(parseSheetConfig(value, name)) };
  },
};

/**
 * A conf-composer.json plus `folder`. The editor drops silently the groups and rows it cannot read and repairs
 * the cells: here they are problems (no cells at all is fine: nothing is tuned).
 */
export function composerProblems(value: unknown): string[] {
  if (!isObject(value)) return ["not a JSON object"];
  if (!folderOf(value)) return [`"folder" is missing`];
  const raw = value as Record<string, unknown>, errors: string[] = [];
  if (raw.version !== undefined && raw.version !== 2) errors.push(`"version" must be 2`);
  if (raw.sheets !== undefined && !isObject(raw.sheets)) errors.push(`"sheets" must be an object`);
  for (const [file, sheet] of Object.entries(isObject(raw.sheets) ? raw.sheets as Record<string, { layout?: unknown }> : {})) {
    if (!isObject(sheet)) errors.push(`sheets["${file}"]: not an object`);
    else if (sheet.layout !== undefined && !isLayout(sheet.layout)) errors.push(`sheets["${file}"]: unknown layout`);
  }
  if (raw.groups === undefined) return errors;
  if (!Array.isArray(raw.groups)) return [...errors, `"groups" must be an array`];
  const state = parseComposerConfig(value)!, names = new Set<string>();
  raw.groups.forEach((g: { name?: unknown; rows?: unknown }, i: number) => {
    const name = String(g?.name ?? "").trim();
    if (!name || /[\\/]/.test(name) || names.has(name)) return errors.push(`groups[${i}]: no name, a bad one or twice`);
    names.add(name);
    if (!Array.isArray(g.rows)) return errors.push(`groups[${i}]: "rows" must be an array`);
    g.rows.forEach((r: { file?: unknown; index?: unknown; cells?: unknown }, j: number) => {
      const at = `groups["${name}"].rows[${j}]`;
      if (typeof r?.file !== "string" || !Number.isInteger(r.index) || (r.index as number) < 0) {
        errors.push(`${at}: needs "file" and "index"`);
      } else if (r.cells !== undefined && (!Array.isArray(r.cells) || (r.cells.length > 0 && r.cells.length !== cellCount(state, r.file)))) {
        errors.push(`${at}: ${cellCount(state, r.file)} cells expected`);
      }
    });
  });
  return errors;
}

const composer: DomainHandler = {
  prepare(_name, value) {
    const errors = composerProblems(value);
    return errors.length ? { error: joinErrors(errors) } : { text: jsonText(value) };
  },
};

const assetManager: DomainHandler = {
  prepare(name, value) {
    const errors = validateAssetConf(name, value);
    if (errors.length) return { error: joinErrors(errors) };
    const config = {
      ...(value as TypeAssetGroupConfig),
      version: ASSET_CONF_VERSION,
    };
    config.src = cleanRel(config.src);
    return { text: formatAssetConf(config) };
  },
};

export const ASSET_HANDLERS = {
  "asset-sheet-editor": sheetEditor,
  "asset-composer": composer,
  "asset-manager": assetManager,
};
