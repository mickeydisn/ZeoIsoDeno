import { assert, assertEquals } from "@std/assert";
import { ARCHETYPES } from "../archetypes.ts";
import { checkModel, formatModel } from "../conf.ts";
import { generateModel } from "../generate.ts";
import { renderMesh } from "../render.ts";
import { TREE_ARCHETYPES } from "../generators/tree.ts";
import { ROCK_ARCHETYPES } from "../generators/rock.ts";
import { PLANT_ARCHETYPES } from "../generators/plant.ts";

const ALL = [...TREE_ARCHETYPES, ...ROCK_ARCHETYPES, ...PLANT_ARCHETYPES];
import type { ModelConf } from "../types.ts";

const model = (archetype: string): ModelConf => ({ version: 1, archetype, style: "lowpoly", description: "", palette: {}, params: {} });

Deno.test("archetypes: every one is registered, its defaults are a valid model", () => {
  for (const a of ALL) {
    assert(ARCHETYPES.get(a.id) === a);
    const full = { ...model(a.id), params: a.defaults, palette: a.palette };
    assertEquals(checkModel(JSON.parse(formatModel(full))).problems, [], a.id);
  }
});

Deno.test("archetypes: default models stay inside their cell, stand on their tile's centre, same seed same bytes", () => {
  for (const a of ALL) {
    for (const seed of [1, 2, 3, 42]) {
      const img = renderMesh(generateModel(model(a.id), seed));
      assertEquals(img.data, renderMesh(generateModel(model(a.id), seed)).data, `${a.id} ${seed}`);
      let n = 0, border = 0, bottom = 0, footX = 0, footN = 0;
      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          if (!img.data[(y * img.width + x) * 4 + 3]) continue;
          n++;
          if (x === 0 || y === 0 || x === img.width - 1 || y === img.height - 1) border++;
          bottom = Math.max(bottom, y);
        }
      }
      for (let x = 0; x < img.width; x++) if (img.data[(bottom * img.width + x) * 4 + 3]) footX += x, footN++;
      assert(n > 40, `${a.id} ${seed}: ${n} px`);
      assertEquals(border, 0, `${a.id} ${seed} touches the cell's border`);
      // The foot: on the tile's centre (96, 184), a few px lower for the trunk's width.
      assert(bottom >= 184 && bottom <= 210, `${a.id} ${seed}: foot at y ${bottom}`);
      assert(Math.abs(footX / footN - 96) < 20, `${a.id} ${seed}: foot at x ${footX / footN}`);
    }
  }
});

Deno.test("trees: changing the crown does not move the trunk", () => {
  const a = generateModel(model("broadleaf"), 9);
  const b = generateModel({ ...model("broadleaf"), params: { crown: { size: 0.2 } } }, 9);
  // The trunk's frustums come first: same vertices.
  assertEquals(a.positions.slice(0, 6 * 4 * 3), b.positions.slice(0, 6 * 4 * 3));
});
