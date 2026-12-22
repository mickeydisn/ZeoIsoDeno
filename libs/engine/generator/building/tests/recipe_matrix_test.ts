/**
 * The hard cases of the recipe matrix (they failed once), the catalogue of 12 layouts x 4 looks
 * as written in iso-config/building-config, and the house every building must grow.
 *
 *   deno test --allow-read libs/engine/generator/building/tests/recipe_matrix_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { pairwiseAxes } from "../recipe/pairwise.ts";
import { axesText, recipeFromAxes } from "../recipe/axes.ts";
import { auditRecipe, auditText } from "../recipe/audit.ts";
import { type Catalogue, catalogueRecipes, lookName } from "../recipe/catalogue.ts";
import { generateWithRetries, mainLayer, withSteps } from "../place.ts";
import { buildingSizes } from "../assets/model.ts";
import { tileLayer } from "../config/model.ts";
import { edgeTypeOf } from "../config/labels.ts";
import type { BuildingConfig } from "../types.ts";
import { BUILDINGS } from "./buildings.ts";

// Matrix ids are places in the all-pairs list: m09, m11, m27.
for (const n of [9, 11, 27]) {
  const axes = pairwiseAxes()[n - 1];
  Deno.test(`matrix m${String(n).padStart(2, "0")} (${axesText(axes)}) passes`, () => {
    const { recipe, audit } = recipeFromAxes(`m${n}`, "x", axes);
    const report = auditRecipe(recipe, { ...audit, seeds: 12 });
    assert(report.pass, auditText(report));
  });
}

/** The building grown with `seed`, as the game does it: has it a house, a door in it? */
function grown(cfg: BuildingConfig, grow: number, seed: number) {
  const main = mainLayer(cfg)!;
  const { result } = generateWithRetries(withSteps(cfg, grow), { isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null }, seed * 101);
  assert(result.ok);
  const tiles = [...result.cells.values()].flatMap((c) => (c.configured && !c.cleaned && c.conf?.t && tileLayer(c.conf.t) === main ? [c.conf.t] : []));
  return { house: tiles.length > 0, door: tiles.some((t) => t.face.some((l) => l !== null && edgeTypeOf(l) === "outD")) };
}

Deno.test("catalogue: the 12 layouts x 4 looks are written and each one grows a house", () => {
  const cat: Catalogue = JSON.parse(Deno.readTextFileSync(new URL("../../../../../iso-config/generator-building-recipe/catalogue.json", import.meta.url)));
  assertEquals(catalogueRecipes(cat).length, 12);
  const looks = cat.layouts.flatMap((l) => l.looks.map((_, i) => lookName(l.id, i)));
  assertEquals(looks.length, 48);
  for (const id of looks) {
    const cfg = BUILDINGS[id];
    assert(cfg, `${id}: no building of iso-config/building-config`);
    assert(cfg.game, `${id}: not in the game`);
    assert(grown(cfg, buildingSizes(cfg)[0].grow, 1).house, `${id}: no house`);
  }
});

Deno.test("default and outpost_a..d: a house and a door on every seed, at every size", () => {
  for (const id of ["default", "outpost_a", "outpost_b", "outpost_c", "outpost_d"]) {
    const cfg = BUILDINGS[id];
    for (const size of buildingSizes(cfg)) {
      for (let seed = 1; seed <= 25; seed++) {
        const g = grown(cfg, size.grow, seed);
        assert(g.house, `${id} ${size.name} seed ${seed}: no house`);
        assert(g.door, `${id} ${size.name} seed ${seed}: no door`);
      }
    }
  }
});
