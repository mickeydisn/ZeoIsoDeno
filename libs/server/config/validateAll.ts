/**
 * Checks every config of iso-config/ as it is on disk, each domain with its own checker. Reads only.
 *
 *   deno task configs:check     lists what is wrong (exit code 1)
 */
import { CONFIG_DOMAIN_IDS, domainInfo } from "@iso-engine/registry/domains.ts";
import { REPO_ROOT } from "../files.ts";
import { CONFIG_HANDLERS } from "../registry.ts";
import { ConfigStore } from "./store.ts";

export interface ConfigProblem {
  /** "iso-config/<folder>/<name>"; the folder alone when the configs do not hold together. */
  config: string;
  error: string;
}

export async function validateAll(store = new ConfigStore(REPO_ROOT, CONFIG_HANDLERS)): Promise<ConfigProblem[]> {
  const out: ConfigProblem[] = [];
  for (const domain of CONFIG_DOMAIN_IDS) {
    const { dir } = domainInfo(domain);
    for (const { name, error } of await store.validate(domain)) {
      out.push({ config: name ? `${dir}/${name}` : dir, error });
    }
  }
  return out;
}

if (import.meta.main) {
  const problems = await validateAll();
  for (const p of problems) console.log(`${p.config}: ${p.error}`);
  console.log(`${CONFIG_DOMAIN_IDS.length} domains checked, ${problems.length} problem(s)`);
  if (problems.length) Deno.exit(1);
}
