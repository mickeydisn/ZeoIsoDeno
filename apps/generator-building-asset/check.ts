/**
 * Checks building configs from the command line: their assets (labels known by the
 * Asset Manager), and their placement at each size for many seeds (see
 * libs/engine/generator/building/assets/health.ts). Exit code 1 when a config has
 * an error or a warning.
 *
 *   deno task building:check                 every config of iso-config/generator-building
 *   deno task building:check shed_a shed_b   these ones
 *   deno task building:check --seeds 40 ...  more seeds per size (default 20)
 */
import { fromFileUrl, join } from "jsr:@std/path@1";
import { BUILDING_CONF_DIR } from "@iso-engine/config/paths.ts";
import { assetLabelsOf } from "@iso-engine/asset/assetLabel.ts";
import { checkTileAssets } from "@iso-engine/generator/building/assets/check.ts";
import { buildingHealth } from "@iso-engine/generator/building/assets/health.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";

// fromFileUrl, not .pathname: "/D:/..." is no path on Windows.
const ROOT = fromFileUrl(new URL("../../", import.meta.url));
const confDir = join(ROOT, BUILDING_CONF_DIR);
const assetDir = join(ROOT, "iso-config", "asset-manager");

const args = [...Deno.args];
let seeds = 20;
const at = args.indexOf("--seeds");
if (at >= 0) {
  seeds = Math.max(1, Number(args[at + 1]) || 20);
  args.splice(at, 2);
}

const labels = new Set<string>();
for (const f of Deno.readDirSync(assetDir)) {
  if (f.name.endsWith(".json")) for (const l of assetLabelsOf(JSON.parse(Deno.readTextFileSync(join(assetDir, f.name))))) labels.add(l);
}
const names = args.length ? args : [...Deno.readDirSync(confDir)]
  .filter((f) => f.name.endsWith(".json") && !f.name.startsWith("_"))
  .map((f) => f.name.slice(0, -5))
  .sort();

let bad = 0;
for (const name of names) {
  let raw: BuildingConfig;
  try {
    raw = JSON.parse(Deno.readTextFileSync(join(confDir, `${name}.json`)));
  } catch (e) {
    console.log(`✗ ${name}: ${(e as Error).message}`);
    bad++;
    continue;
  }
  const issues = checkTileAssets(raw, labels);
  const health = buildingHealth(raw, seeds);
  const sizes = health.sizes.map((s) => `${s.name} ${s.grow}: ${s.placed}/${s.seeds}`).join(" · ");
  const problems = [...issues.map((i) => `${i.level}: ${i.message}`), ...health.warnings];
  console.log(`${problems.length ? "✗" : "✓"} ${name}  (${sizes})`);
  for (const p of problems) console.log(`    ${p}`);
  if (problems.length) bad++;
}
console.log(bad ? `\n${bad}/${names.length} config(s) to look at.` : `\nAll ${names.length} config(s) ok.`);
if (bad) Deno.exit(1);
