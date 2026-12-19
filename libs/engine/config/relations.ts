/**
 * The relations between the configs themselves (not only their domains):
 * which config reads which, built from what the configs say.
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
import { ASSET_DIRECTORY_PATH, ASSET_GEN_DIRECTORY_PATH } from "./paths.ts";
import { cleanRel } from "../core/path.ts";
import { summarize } from "../asset/composer/summary.ts";
import { CONFIG_DOMAIN_IDS, type ConfigDomainId, domainInfo } from "./pipeline.ts";
import { assetLabelsOf, itemAsset } from "../asset/assetLabel.ts";
import { buildingLabels } from "../generator/building/assets/usage.ts";
import { lookReads, VOXEL_BUILDING_GEN_DIR } from "../asset/voxelBuilding/relations.ts";

/** "<domain>/<name>". */
export type ConfigKey = `${ConfigDomainId}/${string}`;

export const configKey = (domain: ConfigDomainId, name: string): ConfigKey => `${domain}/${name}`;

export function parseKey(key: string): { domain: ConfigDomainId; name: string } {
  const cut = key.indexOf("/");
  return { domain: key.slice(0, cut) as ConfigDomainId, name: key.slice(cut + 1) };
}

/** A config as the graph needs it: its parsed value. */
export interface GraphEntry {
  domain: ConfigDomainId;
  name: string;
  value: unknown;
}

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});

export { assetLabelsOf, itemAsset };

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
const READS: Partial<Record<ConfigDomainId, (e: GraphEntry, all: GraphEntry[]) => ConfigKey[] | "all">> = {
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

export class ConfigGraph {
  /** key -> the keys it reads. */
  readonly reads = new Map<ConfigKey, Set<ConfigKey>>();
  /** key -> the keys that read it. */
  readonly readBy = new Map<ConfigKey, Set<ConfigKey>>();
  private readonly order: ConfigKey[];

  constructor(entries: GraphEntry[]) {
    for (const e of entries) {
      const k = configKey(e.domain, e.name);
      this.reads.set(k, new Set());
      this.readBy.set(k, this.readBy.get(k) ?? new Set());
    }
    for (const e of entries) {
      const k = configKey(e.domain, e.name);
      const found = READS[e.domain]?.(e, entries) ?? "all";
      const ups = found === "all"
        ? entries.filter((u) => domainInfo(e.domain).dependsOn.includes(u.domain)).map((u) => configKey(u.domain, u.name))
        : found;
      for (const u of ups) {
        this.reads.get(k)!.add(u);
        this.readBy.get(u)?.add(k);
      }
    }
    // Pipeline order, then by name: an upstream config always comes first.
    const rank = (k: ConfigKey) => CONFIG_DOMAIN_IDS.indexOf(parseKey(k).domain);
    this.order = [...this.reads.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }

  has(key: ConfigKey): boolean {
    return this.reads.has(key);
  }

  /** Every config that reads `keys`, directly or not (not the keys themselves), in pipeline order. */
  downstream(...keys: ConfigKey[]): ConfigKey[] {
    const seen = new Set<ConfigKey>();
    const visit = (k: ConfigKey) => {
      for (const d of this.readBy.get(k) ?? []) {
        if (!seen.has(d)) {
          seen.add(d);
          visit(d);
        }
      }
    };
    keys.forEach(visit);
    for (const k of keys) seen.delete(k);
    return this.order.filter((k) => seen.has(k));
  }

  /** Every config `key` reads, directly or not, in pipeline order. */
  upstream(key: ConfigKey): ConfigKey[] {
    const seen = new Set<ConfigKey>();
    const visit = (k: ConfigKey) => {
      for (const u of this.reads.get(k) ?? []) {
        if (!seen.has(u)) {
          seen.add(u);
          visit(u);
        }
      }
    };
    visit(key);
    return this.order.filter((k) => seen.has(k));
  }

  /** `keys` and their downstream, in pipeline order: what a change of `keys` touches. */
  impact(...keys: ConfigKey[]): ConfigKey[] {
    const set = new Set([...keys.filter((k) => this.has(k)), ...this.downstream(...keys)]);
    return this.order.filter((k) => set.has(k));
  }

  /** The graph as plain data (for GET /api/config/graph). */
  toJSON(): { nodes: ConfigKey[]; edges: [ConfigKey, ConfigKey][] } {
    const edges: [ConfigKey, ConfigKey][] = [];
    for (const [k, ups] of this.reads) for (const u of ups) edges.push([u, k]);
    return { nodes: this.order, edges };
  }
}

export const configGraph = (entries: GraphEntry[]): ConfigGraph => new ConfigGraph(entries);
