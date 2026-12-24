/**
 * The graph of the configs (not only of their domains): which config reads which.
 *
 *   const graph = new ConfigGraph(entries, reads, domains);
 *   graph.downstream("asset-sheet-editor/perso")  -> ["asset-composer/perso", "asset-manager/PersoCity", ...]
 *
 * Generic: `reads` says what a config of each domain reads. The project's is
 * `configGraph(entries)` (@iso-engine/registry/configGraph.ts), the only place that knows every domain.
 * Pure: the pipeline (server) and the UIs (to show what a change touches) use it.
 */
import type { ConfigDomainId, ConfigDomains } from "./pipeline.ts";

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

/**
 * For each domain: the configs an entry reads, among `all`. "all" (or no line): every
 * config of the domains it depends on (no finer link).
 */
export type ConfigReads = Partial<Record<ConfigDomainId, (e: GraphEntry, all: GraphEntry[]) => ConfigKey[] | "all">>;

export class ConfigGraph {
  /** key -> the keys it reads. */
  readonly reads = new Map<ConfigKey, Set<ConfigKey>>();
  /** key -> the keys that read it. */
  readonly readBy = new Map<ConfigKey, Set<ConfigKey>>();
  private readonly order: ConfigKey[];

  constructor(entries: GraphEntry[], reads: ConfigReads, domains: ConfigDomains) {
    const ids = Object.keys(domains);
    for (const e of entries) {
      const k = configKey(e.domain, e.name);
      this.reads.set(k, new Set());
      this.readBy.set(k, this.readBy.get(k) ?? new Set());
    }
    for (const e of entries) {
      const k = configKey(e.domain, e.name);
      const found = reads[e.domain]?.(e, entries) ?? "all";
      const ups = found === "all"
        ? entries.filter((u) => domains[e.domain].dependsOn.includes(u.domain)).map((u) => configKey(u.domain, u.name))
        : found;
      for (const u of ups) {
        this.reads.get(k)!.add(u);
        this.readBy.get(u)?.add(k);
      }
    }
    // Pipeline order, then by name: an upstream config always comes first.
    const rank = (k: ConfigKey) => ids.indexOf(parseKey(k).domain);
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
