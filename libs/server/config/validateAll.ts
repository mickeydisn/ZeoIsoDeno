/**
 * Checks every config of iso-config/ as it is on disk, each domain with its own checker. Reads only.
 *
 *   deno task configs:check     lists what is wrong (exit code 1), and the warnings (they do not fail)
 */
import { CONFIG_DOMAIN_IDS, domainInfo } from "@iso-engine/registry/domains.ts";
import { REPO_ROOT } from "../files.ts";
import { CONFIG_HANDLERS } from "../registry.ts";
import { rulesWarnings } from "../rules/configHandler.ts";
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

/** What is worth saying and does not make a config wrong: the fields of the rules the game does not read. */
export async function configWarnings(store = new ConfigStore(REPO_ROOT, CONFIG_HANDLERS)): Promise<ConfigProblem[]> {
  const { entries } = await store.readAll("game-rules", { seed: false });
  const config = domainInfo("game-rules").dir;
  return rulesWarnings(Object.fromEntries(entries.map((e) => [e.name, e.value]))).map((error) => ({ config, error }));
}

if (import.meta.main) {
  for (const w of await configWarnings()) console.log(`warning ${w.config}: ${w.error}`);
  const problems = await validateAll();
  for (const p of problems) console.log(`${p.config}: ${p.error}`);
  console.log(`${CONFIG_DOMAIN_IDS.length} domains checked, ${problems.length} problem(s)`);
  if (problems.length) Deno.exit(1);
}
