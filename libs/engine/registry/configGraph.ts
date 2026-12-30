/**
 * What each config reads, domain by domain, built from what the configs say:
 * the graph of the project (generic part: config/relations.ts).
 *
 *   sheet-editor <dir>   <- the source PNGs of img/asset-gen/<dir> (and the animation variants exporting there)
 *   composer <name>      <- sheet-editor <dir>   when it reads img/asset-gen/<dir>
 *   manager <group>      <- composer <name>      when its src is in the composer's output folder
 *   map <name>           <- manager <group>      when an item uses one of its asset labels
 *   2D kit <name>        <- manager <group>      when a piece draws one of its asset labels
 *                                                 (every manager config while a label is found in none:
 *                                                 a renamed or removed label is checked again)
 *   building <name>      <- its graph, its 2D and 3D kits
 *   city                 <- every map and building config (no finer link known yet)
 *
 *   const graph = configGraph(entries);
 *   graph.downstream("asset-sheet-editor/perso")  -> ["asset-composer/perso", "asset-manager/PersoCity", ...]
 *
 * Pure: the pipeline (server) and the UIs (to show what a change touches) use it.
 */
import { assetLabelsOf, itemAsset } from "../asset/assetLabel.ts";
import { summarize } from "../asset/composer/summary.ts";
import { kit2dName, kitEnvModels, VOXEL_KIT_GEN_DIR } from "../generator/voxelBuilding/model/relations.ts";
import { ASSET_DIRECTORY_PATH, ASSET_GEN_DIRECTORY_PATH } from "../config/paths.ts";
import { ConfigGraph, type ConfigKey, configKey, type ConfigReads, type GraphEntry } from "../config/relations.ts";
import { CONFIG_DOMAINS } from "./domains.ts";
import { cleanRel } from "../core/path.ts";
import { drawnLabels } from "../generator/building/assets/usage.ts";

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
  "asset-voxel-building-kit": (e, all) => {
    // A 3D kit reads the Voxel Environment models of its yard.
    const models = new Set(kitEnvModels(e.value));
    return all.filter((m) => m.domain === "asset-voxel-model" && models.has(m.name)).map((m) => configKey(m.domain, m.name));
  },
  "asset-sheet-editor": (e, all) =>
    // An animation variant exports its sheets into img/asset-gen/<exportDir>; a Voxel Environment sheet into its out
    // folder; a 3D building kit drawn in 2D into voxel-kit.
    all.filter((v) =>
      (v.domain === "generator-animation" && asRecord(v.value).exportDir === e.name) ||
      (v.domain === "asset-voxel-env" && voxelGenDir(v.value) === genDir(e.name)) ||
      (v.domain === "asset-voxel-building-kit" && genDir(VOXEL_KIT_GEN_DIR) === genDir(e.name))
    ).map((v) => configKey(v.domain, v.name)),
  "asset-composer": (e, all) => {
    const source = summarize(e.name, e.value).source;
    // Its source folder's Sheet Editor config, and the Voxel Environment sheets written there (rendered in the same run).
    return all.filter((s) =>
      (s.domain === "asset-sheet-editor" && genDir(s.name) === source) ||
      (s.domain === "asset-voxel-env" && voxelGenDir(s.value) === source) ||
      (s.domain === "asset-voxel-building-kit" && genDir(VOXEL_KIT_GEN_DIR) === source)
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
  "asset-building-kit": (e, all) => assetsDrawn(e.value, all),
  "building-config": (e, all) => {
    // A building reads its graph, the kits of its layers and tiles, and the pictures of its own tiles.
    const b = asRecord(e.value), kits = new Set<string>(), kits3d = new Set<string>();
    for (const l of Object.values(asRecord(b.layers)).map(asRecord)) {
      kits.add(String(l.kit ?? ""));
      const k3 = asRecord(l.kit3d);
      kits3d.add(String(k3.kit ?? ""));
      // the 2D game draws the 2D version of the 3D kit
      if (k3.kit) kits.add(kit2dName(String(k3.kit), k3.colors ? String(k3.colors) : undefined));
    }
    for (const t of Object.values(asRecord(b.tiles))) kits3d.add(String(asRecord(asRecord(t).look3d).kit ?? ""));
    return [
      ...all.filter((c) =>
        (c.domain === "generator-building-graph" && c.name === b.graph) ||
        (c.domain === "asset-building-kit" && kits.has(c.name)) ||
        (c.domain === "asset-voxel-building-kit" && kits3d.has(c.name))
      ).map((c) => configKey(c.domain, c.name)),
      ...assetsDrawn(e.value, all),
    ];
  },
};

/** The Asset Manager configs whose labels a kit or a building draws; all of them when one is unknown (renamed or removed: checked again). */
function assetsDrawn(value: unknown, all: GraphEntry[]): ConfigKey[] {
  const labels = drawnLabels(value);
  const managers = all.filter((m) => m.domain === "asset-manager");
  const known = new Set(managers.flatMap((m) => assetLabelsOf(m.value)));
  if ([...labels].some((l) => !known.has(l))) return managers.map((m) => configKey(m.domain, m.name));
  return assetsUsing(labels, all);
}

/** The Asset Manager configs that hold one of `labels`. */
function assetsUsing(labels: Set<string>, all: GraphEntry[]): ConfigKey[] {
  if (!labels.size) return [];
  return all.filter((m) => {
    if (m.domain !== "asset-manager") return false;
    const images = asRecord(m.value).images;
    return Array.isArray(images) && images.some((im) => labels.has(String(asRecord(im).label)));
  }).map((m) => configKey(m.domain, m.name));
}

export const configGraph = (entries: GraphEntry[]): ConfigGraph => new ConfigGraph(entries, READS, CONFIG_DOMAINS);
