/**
 * How config domains feed each other: the generic part. A domain is one folder
 * of iso-config/ that says which domains it reads (`dependsOn`). The project's
 * domains are listed in @iso-engine/registry/domains.ts.
 *
 * A tool listens to the changes "affecting" it (its own domain and every
 * domain upstream of it): see ConfigFilter in bus.ts.
 *
 * Browser-safe: no Deno API here.
 */

/** Id of a domain (the names are in registry/domains.ts). */
export type ConfigDomainId = string;

export interface ConfigDomainInfo {
  /** Folder of the domain, relative to the repository root. */
  dir: string;
  /** Shown in logs and UIs. */
  label: string;
  /** The domains this one reads: a change there may change what this one means. */
  dependsOn: readonly ConfigDomainId[];
  /**
   * Files of a config, when a config is a folder (<dir>/<name>/<part>.json);
   * absent: a config is one file, <dir>/<name>.json.
   */
  parts?: readonly string[];
}

/** Every domain of the project by id; the keys are in pipeline order (a domain comes after the ones it depends on). */
export type ConfigDomains = Readonly<Record<ConfigDomainId, ConfigDomainInfo>>;

/** A config name (file or folder name, no .json): letters, digits, _ and -. Same rule as ASSET_CONF_NAME. */
export const CONFIG_NAME = /^[A-Za-z0-9_-]{1,64}$/;

/** Every domain `id` reads, directly or not (not `id` itself), in pipeline order. */
export function upstreamIn(domains: ConfigDomains, id: ConfigDomainId): ConfigDomainId[] {
  const seen = new Set<ConfigDomainId>();
  const visit = (d: ConfigDomainId) => {
    for (const up of domains[d].dependsOn) {
      if (!seen.has(up)) {
        seen.add(up);
        visit(up);
      }
    }
  };
  visit(id);
  return Object.keys(domains).filter((d) => seen.has(d));
}
