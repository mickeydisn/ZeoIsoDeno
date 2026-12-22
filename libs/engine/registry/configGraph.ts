/**
 * What each config reads, domain by domain, built from what the configs say:
 * the graph of the project (generic part: config/relations.ts).
 *
 *   sheet-editor <dir>   <- the source PNGs of img/asset-gen/<dir> (and the animation variants exporting there)
 *   composer <name>      <- sheet-editor <dir>   when it reads img/asset-gen/<dir>
 *   manager <group>      <- composer <name>      when its src is in the composer's output folder
 *   map <name>           <- manager <group>      when an item uses one of its asset labels
 *   building <name>      <- manager <group>      when a variant of a tile draws one of its asset labels
 *                                                 (every manager config while a label is found in none:
 *                                                 a renamed or removed label is checked again)
 *   city                 <- every map and building config (no finer link known yet)
 *
 *   const graph = configGraph(entries);
 *   graph.downstream("asset-sheet-editor/perso")  -> ["asset-composer/perso", "asset-manager/PersoCity", ...]
 *
 * Pure: the pipeline (server) and the UIs (to show what a change touches) use it.
 */
import { assetLabelsOf, itemAsset } from "../asset/assetLabel.ts";
import { summarize } from "../asset/composer/summary.ts";
import { lookReads, VOXEL_BUILDING_GEN_DIR } from "../asset/voxelBuilding/relations.ts";
import { ASSET_DIRECTORY_PATH, ASSET_GEN_DIRECTORY_PATH } from "../config/paths.ts";
import { ConfigGraph, type ConfigKey, configKey, type ConfigReads, type GraphEntry } from "../config/relations.ts";
import { cleanRel } from "../core/path.ts";
import { buildingLabels } from "../generator/building/assets/usage.ts";

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});

/** The folder of img/asset-gen a Voxel Environment sheet writes into (from its `out`). */
const voxelGenDir = (value: unknown): string => {
  const out = cleanRel(String(asRecord(value).out ?? ""));
  return genDir(out.includes("/") ? out.slice(0, out.lastIndexOf("/")) : "");
};

/** The folder of img/asset-gen a sheet-editor config is about (its name). */
const genDir = (dir: string) => cleanRel(`${ASSET_GEN_DIRECTORY_PATH}/${dir}`);

/**
 * For each domain: the configs an entry reads, among `all`. "all": every
 * config of the domains it depends on (no finer link).
 */
const READS: ConfigReads = {
  "asset-voxel-env": (e, all) => {
    // A Voxel Environment sheet reads the models its rows cite.
    const rows = asRecord(e.value).rows;
    const models = new Set((Array.isArray(rows) ? rows : []).map((r) => String(asRecord(r).model ?? "")));
    return all.filter((m) => m.domain === "asset-voxel-model" && models.has(m.name)).map((m) => configKey(m.domain, m.name));
  },
  "asset-voxel-building": (e, all) => {
    // A look reads its kits, the Voxel Environment models of their yards, and its building (generator-building).
    const r = lookReads(e.value, (kit) => all.find((k) => k.domain === "asset-voxel-kit" && k.name === kit)?.value);
    return all.filter((c) =>
      (c.domain === "asset-voxel-kit" && r.kits.has(c.name)) ||
      (c.domain === "asset-voxel-model" && r.models.has(c.name)) ||
      (c.domain === "generator-building" && c.name === r.building)
    ).map((c) => configKey(c.domain, c.name));
  },
  "asset-sheet-editor": (e, all) =>
    // An animation variant exports its sheets into img/asset-gen/<exportDir>; a Voxel Environment sheet into its out
    // folder; a Voxel Building look into voxel-building.
    all.filter((v) =>
      (v.domain === "generator-animation" && asRecord(v.value).exportDir === e.name) ||
      (v.domain === "asset-voxel-env" && voxelGenDir(v.value) === genDir(e.name)) ||
      (v.domain === "asset-voxel-building" && genDir(VOXEL_BUILDING_GEN_DIR) === genDir(e.name))
    ).map((v) => configKey(v.domain, v.name)),
  "asset-composer": (e, all) => {
    const source = summarize(e.name, e.value).source;
    // Its source folder's Sheet Editor config, and the Voxel Environment sheets written there (rendered in the same run).
    return all.filter((s) =>
      (s.domain === "asset-sheet-editor" && genDir(s.name) === source) ||
      (s.domain === "asset-voxel-env" && voxelGenDir(s.value) === source) ||
      (s.domain === "asset-voxel-building" && genDir(VOXEL_BUILDING_GEN_DIR) === source)
    ).map((s) => configKey(s.domain, s.name));
  },
  "asset-manager": (e, all) => {
    const src = cleanRel(`${ASSET_DIRECTORY_PATH}/${cleanRel(asRecord(e.value).src)}`);
    return all.filter((c) => {
      if (c.domain !== "asset-composer") return false;
      const target = summarize(c.name, c.value).target;
      return !!target && (src === target || src.startsWith(target + "/"));
    }).map((c) => configKey(c.domain, c.name));
  },
  "generator-map": (e, all) => {
    const items = asRecord(asRecord(e.value).items).items;
    return assetsUsing(new Set((Array.isArray(items) ? items : []).map((it) => itemAsset(String(asRecord(it).key ?? "")))), all);
  },
  "generator-building": (e, all) => {
    const labels = buildingLabels(e.value);
    const found = assetsUsing(labels, all);
    const known = new Set(all.filter((m) => m.domain === "asset-manager").flatMap((m) => assetLabelsOf(m.value)));
    if ([...labels].some((l) => !known.has(l))) {
      // Every manager config, but the Voxel Building's own exports: they read this building (no loop).
      return all.filter((m) => m.domain === "asset-manager" && !madeFromVoxelBuilding(m.value))
        .map((m) => configKey(m.domain, m.name));
    }
    return found;
  },
};

/** An Asset Manager config of a Voxel Building sheet (its src in voxel-building/). */
const madeFromVoxelBuilding = (value: unknown): boolean =>
  cleanRel(String(asRecord(value).src ?? "")).startsWith(`${VOXEL_BUILDING_GEN_DIR}/`);

/** The Asset Manager configs that hold one of `labels`. */
function assetsUsing(labels: Set<string>, all: GraphEntry[]): ConfigKey[] {
  if (!labels.size) return [];
  return all.filter((m) => {
    if (m.domain !== "asset-manager") return false;
    const images = asRecord(m.value).images;
    return Array.isArray(images) && images.some((im) => labels.has(String(asRecord(im).label)));
  }).map((m) => configKey(m.domain, m.name));
}

export const configGraph = (entries: GraphEntry[]): ConfigGraph => new ConfigGraph(entries, READS);
