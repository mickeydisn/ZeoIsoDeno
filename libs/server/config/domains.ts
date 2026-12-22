/**
 * How the config store checks and formats each domain of iso-config/: the
 * same functions the tools use, so a config saved through the store has the
 * bytes the tool would write.
 *
 * A new domain: add it to CONFIG_DOMAINS (@iso-engine/config/pipeline.ts),
 * then its handler here.
 */
import { ASSET_CONF_VERSION } from "@iso-engine/config/paths.ts";
import { formatAssetConf, validateAssetConf } from "../assetConfigFiles.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import {
  defaultCityConf,
  formatCityConf,
} from "@iso-engine/generator/city/conf.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import {
  formatConfig as formatSheetConfig,
  parseConfig as parseSheetConfig,
  validateConfig as validateSheetConfig,
} from "@iso-engine/asset/sheet/model.ts";
import { folderOf } from "@iso-engine/asset/composer/summary.ts";
import {
  DEFAULT_VARIANT,
  defaultVariant,
  formatVariant,
  normalizeVariant,
  validateVariant,
} from "@iso-engine/generator/anim/model.ts";
import {
  defaultMapConf,
  formatMapFiles,
  parseMapFiles,
} from "@iso-engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import { MAP_FILES, type MapFiles } from "@iso-engine/generator/map/types.ts";
import { prepareConfig as prepareCityConfig } from "@iso-engine/generator/city/model.ts";
import {
  checkModel as checkVoxelModel,
  checkSheet as checkVoxelSheet,
  formatModel as formatVoxelModel,
  formatSheet as formatVoxelSheet,
} from "@iso-engine/asset/voxelEnv/conf.ts";
import { checkKit, checkLook, formatKit, formatLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { formatBuildingConfig } from "@iso-engine/generator/building/config/format.ts";
import type { DomainHandler, DomainHandlers } from "./store.ts";

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** The text of a plain JSON config: 2-space indent, final newline. */
const jsonText = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

const joinErrors = (errors: string[], max = 8) =>
  errors.slice(0, max).join("; ") +
  (errors.length > max ? ` (+${errors.length - max} more)` : "");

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

const animVariants: DomainHandler = {
  prepare(name, value) {
    const errors = validateVariant(name, value);
    if (errors.length) return { error: joinErrors(errors) };
    const variant = normalizeVariant(value, name);
    variant.name = name;
    return { text: formatVariant(variant) };
  },
  seeds: { [DEFAULT_VARIANT]: () => formatVariant(defaultVariant()) },
  locked: [DEFAULT_VARIANT],
};

const mapGenerator: DomainHandler = {
  /** `value`: { world, noise, relief, biomes, items }, each the parsed JSON of its file. Every file must be valid. */
  prepare(_name, value) {
    if (!isObject(value)) {
      return { error: `expected { ${MAP_FILES.join(", ")} }` };
    }
    const texts: Partial<MapFiles> = {};
    for (const k of MAP_FILES) {
      if (value[k] === undefined) return { error: `${k}.json: missing` };
      texts[k] = JSON.stringify(value[k]);
    }
    const { conf, problems } = parseMapFiles(texts);
    return problems.length
      ? { error: joinErrors(problems) }
      : { text: { ...formatMapFiles(conf) } };
  },
  seeds: { [MAP_TEMPLATE]: () => ({ ...formatMapFiles(defaultMapConf()) }) },
  locked: [MAP_TEMPLATE],
};

const building: DomainHandler = {
  prepare(_name, value) {
    return isObject(value)
      ? { text: formatBuildingConfig(value) }
      : { error: "not a JSON object" };
  },
  locked: ["default"],
};

const city: DomainHandler = {
  prepare(_name, value) {
    const ready = prepareCityConfig(JSON.stringify(value));
    return "error" in ready ? ready : { text: ready.text };
  },
  seeds: {
    default: () => {
      const conf = defaultCityConf();
      conf.description =
        "The game's DEFAULT_CITY_PARAM (@iso-engine/generator/city/conf.ts).";
      return formatCityConf(conf);
    },
  },
  locked: ["default"],
};

/** Game rules: checked and formatted by the engine (@iso-engine/game/rules.ts); a file with a problem is refused. */
const gameRules: DomainHandler = {
  prepare(_name, value) {
    const { rules, problems } = checkRules(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatRules(rules) };
  },
};

/** Voxel Environment models and sheets: checked and formatted by the engine (@iso-engine/asset/voxelEnv/conf.ts). */
const voxelModel: DomainHandler = {
  prepare(_name, value) {
    const { conf, problems } = checkVoxelModel(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatVoxelModel(conf) };
  },
};

const voxelSheet: DomainHandler = {
  prepare(_name, value) {
    const { conf, problems } = checkVoxelSheet(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatVoxelSheet(conf) };
  },
};

/** Voxel Building kits and looks: checked and formatted by the engine (@iso-engine/asset/voxelBuilding/conf.ts). */
const voxelKit: DomainHandler = {
  prepare(_name, value) {
    const { conf, problems } = checkKit(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatKit(conf) };
  },
};

const voxelLook: DomainHandler = {
  prepare(_name, value) {
    const { conf, problems } = checkLook(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatLook(conf) };
  },
};

export const CONFIG_HANDLERS: DomainHandlers = {
  "asset-voxel-model": voxelModel,
  "asset-voxel-env": voxelSheet,
  "asset-voxel-kit": voxelKit,
  "asset-voxel-building": voxelLook,
  "asset-sheet-editor": sheetEditor,
  "asset-composer": composer,
  "asset-manager": assetManager,
  "generator-animation": animVariants,
  "generator-map": mapGenerator,
  "generator-building": building,
  "generator-city": city,
  "game-rules": gameRules,
};
