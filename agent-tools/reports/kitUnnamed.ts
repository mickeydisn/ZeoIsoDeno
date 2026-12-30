/**
 * Voxel kit model names that no config, code string or rule mentions (candidates only: names can be built at run time). Read only.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/reports/kitUnnamed.ts
 * Output: a line for each table with its unnamed models.
 */
import { fromFileUrl } from "jsr:@std/path@1";
const R = fromFileUrl(new URL("../..", import.meta.url)).replace(/\/$/, ""), K = `${R}/libs/engine/generator/voxelBuilding/kits`;
const tables: [string, Record<string, unknown>][] = [];
const { QUARTER_MODELS } = await import(`${K}/quarters/quarters.ts`);
for (const [n, t] of Object.entries(QUARTER_MODELS)) tables.push([n, t as Record<string, unknown>]);
tables.push(["home", (await import(`${K}/homes/homes.ts`)).HOME_MODELS], ["research", (await import(`${K}/research/research.ts`)).RESEARCH_MODELS], ["craft", (await import(`${K}/crafts/crafts.ts`)).CRAFT_MODELS]);
let text = "";
async function walk(d: string) {
  for await (const e of Deno.readDir(d)) {
    const p = `${d}/${e.name}`;
    if (e.isDirectory) { if (!["node_modules", "_archive", "tests", "kits", "asset-composer"].includes(e.name)) await walk(p); }
    else if (/\.(json|ts|js)$/.test(e.name)) text += await Deno.readTextFile(p);
  }
}
for (const d of ["iso-config", "libs", "iso-game", "apps"]) await walk(`${R}/${d}`);
for (const [n, t] of tables) {
  const miss = Object.keys(t).filter((k) => !new RegExp(`\\b${k}\\b`).test(text) && !new RegExp(`\\b${k.replace(/\d.*$/, "")}\\b`).test(text));
  console.log(n, Object.keys(t).length, "unnamed:", miss.join(" "));
}
