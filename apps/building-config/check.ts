/**
 * Checks the buildings from the command line: their files (graph, kits, colours found), their pictures (labels known by
 * the Asset Manager), if they are full 3D, and their placement at each size for many seeds (see
 * libs/engine/generator/building/assets/health.ts). Exit code 1 when a building has an error or a warning.
 *
 *   deno task building:check                 every building of iso-config/building-config
 *   deno task building:check shed_a shed_b   these ones
 *   deno task building:check --seeds 40 ...  more seeds per size (default 20)
 */
import { fromFileUrl, join } from "jsr:@std/path@1";
import { ASSET_CONF_DIR, BUILDING_CONF_DIR, BUILDING_GRAPH_DIR, BUILDING_KIT_DIR, VOXEL_BUILDING_KITS_DIR } from "@iso-engine/config/paths.ts";
import { assetLabelsOf } from "@iso-engine/asset/assetLabel.ts";
import { coverOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import { readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { checkTileAssets } from "@iso-engine/generator/building/assets/check.ts";
import { buildingHealth } from "@iso-engine/generator/building/assets/health.ts";

// fromFileUrl, not .pathname: "/D:/..." is no path on Windows.
const ROOT = fromFileUrl(new URL("../../", import.meta.url));
const read = (dir: string): Record<string, unknown> =>
  Object.fromEntries([...Deno.readDirSync(join(ROOT, dir))].filter((f) => f.name.endsWith(".json")).map((f) => [f.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(join(ROOT, dir, f.name)))]));

const args = [...Deno.args];
let seeds = 20;
const at = args.indexOf("--seeds");
if (at >= 0) {
  seeds = Math.max(1, Number(args[at + 1]) || 20);
  args.splice(at, 2);
}

const labels = new Set(Object.values(read(ASSET_CONF_DIR)).flatMap((c) => [...assetLabelsOf(c as Parameters<typeof assetLabelsOf>[0])]));
const lib = readLibrary({ graphs: read(BUILDING_GRAPH_DIR), kits: read(BUILDING_KIT_DIR), kits3d: read(VOXEL_BUILDING_KITS_DIR), buildings: read(BUILDING_CONF_DIR) });
const names = args.length ? args : Object.keys(lib.recipes).filter((n) => !n.startsWith("_")).sort();

let bad = 0;
for (const p of lib.problems.filter((p) => !p.startsWith("building "))) console.log(`✗ ${p}`), bad++;
for (const name of names) {
  const config = lib.configs[name];
  const problems = lib.problems.filter((p) => p.startsWith(`building ${name}: `)).map((p) => p.slice(name.length + 11));
  let sizes = "";
  if (!config) problems.push("not a building that can be read");
  else {
    const health = buildingHealth(config, seeds);
    problems.push(...checkTileAssets(config, labels).map((i) => `${i.level}: ${i.message}`), ...health.warnings);
    const { full3d, missing3d } = coverOf(lib.recipes[name], lib.parts);
    sizes = `${full3d ? "full 3D" : `no 3D: ${missing3d.join(", ") || "nothing drawn"}`} · ${health.sizes.map((s) => `${s.name} ${s.grow}: ${s.placed}/${s.seeds}`).join(" · ")}`;
  }
  console.log(`${problems.length ? "✗" : "✓"} ${name}  (${sizes})`);
  for (const p of problems) console.log(`    ${p}`);
  if (problems.length) bad++;
}
console.log(bad ? `\n${bad} thing(s) to look at.` : `\nAll ${names.length} building(s) ok.`);
if (bad) Deno.exit(1);
