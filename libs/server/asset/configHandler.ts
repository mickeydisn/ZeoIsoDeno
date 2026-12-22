/** How the store checks and formats the asset domains. */
import { isObject } from "@iso-engine/core/json.ts";
import { ASSET_CONF_VERSION } from "@iso-engine/config/paths.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { formatConfig as formatSheetConfig, parseConfig as parseSheetConfig, validateConfig as validateSheetConfig } from "@iso-engine/asset/sheet/model.ts";
import { folderOf } from "@iso-engine/asset/composer/summary.ts";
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

const composer: DomainHandler = {
  prepare(_name, value) {
    if (!isObject(value)) return { error: "not a JSON object" };
    if (!folderOf(value)) return { error: `"folder" is missing` };
    return { text: jsonText(value) };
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
