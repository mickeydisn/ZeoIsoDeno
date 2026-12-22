/**
 * The named layouts of the recipe catalogue (iso-config/generator-building-recipe/catalogue.json):
 * compiles each one and audits it (PLAN.md 2.6). Exit code 1 when one fails.
 *
 *   deno task building:recipes                  every layout, 40 seeds per size
 *   deno task building:recipes cottage keep     these ones
 *   deno task building:recipes --seeds 10       fewer seeds (faster); 0 = no audit
 *   deno task building:looks                    write every look: <layout>_a/_b/_c in
 *                                               iso-config/building-config (the catalogue's
 *                                               themes, banana3-roles.json), with the graph and
 *                                               the 2D kits it needs that are not there yet. A
 *                                               building that differs from what its theme gives
 *                                               (edited by hand) is kept, unless --force; its 3D
 *                                               kits are always kept.
 */
import { BUILDING_CONF_DIR, BUILDING_GRAPH_DIR, BUILDING_KIT_DIR, BUILDING_RECIPE_DIR } from "@iso-engine/config/paths.ts";
import { applyTheme, type Roles, type Theme } from "@iso-engine/generator/building/recipe/theme.ts";
import { lookName } from "@iso-engine/generator/building/recipe/catalogue.ts";
import { checkBuilding, checkGraph, checkKit2d, formatBuilding, formatGraph, formatKit2d } from "@iso-engine/generator/building/assemble/conf.ts";
import { splitBuilding } from "@iso-engine/generator/building/assemble/split.ts";
import { type Catalogue, catalogueRecipes } from "@iso-engine/generator/building/recipe/catalogue.ts";
import { auditRecipe, auditText } from "@iso-engine/generator/building/recipe/audit.ts";
import { compileRecipe } from "@iso-engine/generator/building/recipe/compile.ts";
import { smallestRects } from "@iso-engine/generator/building/recipe/feasible.ts";
import { axesText } from "@iso-engine/generator/building/recipe/axes.ts";

const ROOT = new URL("../../../", import.meta.url);
const args = [...Deno.args];
const flag = (name: string) => {
  const i = args.indexOf(name);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};
const write = flag("--write");
const force = flag("--force");
let seeds = 40;
const at = args.indexOf("--seeds");
if (at >= 0) {
  const n = Number(args[at + 1]);
  seeds = Number.isFinite(n) ? Math.max(0, n) : 40;
  args.splice(at, 2);
}

const catalogue: Catalogue = JSON.parse(Deno.readTextFileSync(new URL(`${BUILDING_RECIPE_DIR}/catalogue.json`, ROOT)));
const all = catalogueRecipes(catalogue);
const unknown = args.filter((a) => !all.some((r) => r.entry.id === a));
if (unknown.length) {
  console.error(`unknown layout: ${unknown.join(", ")} (known: ${all.map((r) => r.entry.id).join(", ")})`);
  Deno.exit(2);
}
const recipeDir = new URL(`${BUILDING_RECIPE_DIR}/`, ROOT);
const roles: Roles = JSON.parse(Deno.readTextFileSync(new URL("banana3-roles.json", recipeDir))).roles;
const themeOf = (id: string): Theme => JSON.parse(Deno.readTextFileSync(new URL(`themes/${id}.json`, recipeDir)));
/** The graphs and 2D kits already there, used again when they fit. */
const readAll = <T>(dir: string, check: (v: unknown) => { conf: T }): Record<string, T> =>
  Object.fromEntries([...Deno.readDirSync(new URL(`${dir}/`, ROOT))].filter((e) => e.name.endsWith(".json")).sort((a, b) => (a.name < b.name ? -1 : 1))
    .map((e) => [e.name.slice(0, -5), check(JSON.parse(Deno.readTextFileSync(new URL(`${dir}/${e.name}`, ROOT)))).conf]));
const have = { graphs: readAll(BUILDING_GRAPH_DIR, checkGraph), kits: readAll(BUILDING_KIT_DIR, checkKit2d) };
let bad = 0, written = 0, kept = 0;
for (const { recipe, audit, entry } of all.filter((r) => !args.length || args.includes(r.entry.id))) {
  const { config, report } = compileRecipe(recipe);
  const minHouse = smallestRects(config, "H", 6).map(([w, h]) => `${w}x${h}`).join(" ");
  console.log(`\n${entry.id}  [${axesText(entry.axes)}]  ${report.groups.length} labels, ${config.faceLinks.length} links, min house ${minHouse || "none ≤ 6x6"}`);
  if (seeds > 0) {
    const a = auditRecipe(recipe, { ...audit, seeds });
    console.log(auditText(a));
    if (!a.pass) bad++;
  }
  if (!write) continue;
  entry.looks.forEach((themeId, i) => {
    const id = lookName(entry.id, i);
    const look = applyTheme(config, report, themeOf(themeId), roles, { id, layoutName: entry.name, description: entry.description });
    const file = new URL(`${BUILDING_CONF_DIR}/${id}.json`, ROOT);
    let old: string | null = null;
    try {
      old = Deno.readTextFileSync(file);
    } catch { /* new file */ }
    const made = splitBuilding(id, look, have), before = old ? checkBuilding(JSON.parse(old)).conf : null;
    // a layer that wears a 3D kit was set in Building Config: it stays, with its tiles; the theme's 2D kit is not needed
    const solid = Object.entries(before?.layers ?? {}).filter(([, l]) => l.kit3d);
    for (const [layer, l] of solid) made.recipe.layers[layer] = l;
    if (solid.length && before) made.recipe.tiles = before.tiles;
    const worn = new Set(Object.values(made.recipe.layers).map((l) => l.kit));
    for (const n of Object.keys(made.kits)) if (!worn.has(n)) delete made.kits[n];
    if (before?.seed3d !== undefined) made.recipe.seed3d = before.seed3d;
    const text = formatBuilding(checkBuilding(made.recipe).conf);
    if (old !== null && old !== text && !force) {
      console.log(`  kept ${id}.json: it differs from the ${themeId} theme (edited by hand?); --force to overwrite`);
      kept++;
      return;
    }
    if (old !== text) {
      for (const [n, g] of Object.entries(made.graphs)) Deno.writeTextFileSync(new URL(`${BUILDING_GRAPH_DIR}/${n}.json`, ROOT), formatGraph(have.graphs[n] = g));
      for (const [n, k] of Object.entries(made.kits)) Deno.writeTextFileSync(new URL(`${BUILDING_KIT_DIR}/${n}.json`, ROOT), formatKit2d(have.kits[n] = k));
      Deno.writeTextFileSync(file, text);
      written++;
    }
    console.log(`  ${old === text ? "same" : "wrote"} ${id}.json (${themeId})`);
  });
}
if (write) console.log(`\n${written} look file(s) written, ${kept} kept`);
console.log(bad ? `\n${bad} layout(s) fail` : "\nall layouts pass");
Deno.exit(bad ? 1 : 0);
