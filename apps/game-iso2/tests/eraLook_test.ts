import { assert, assertEquals } from "jsr:@std/assert";
import { eraModel } from "@iso-engine/game/sites/eraLook.ts";
import { PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { camp } from "../../../libs/engine/game/tests/helpers.ts";

const def = (id: string) => ({ id, building: "x" });

Deno.test("the wall and the decorations take the look of the age, the rest keeps its own", () => {
  assertEquals(eraModel(def("mur"), 3), "mur_age3");
  assertEquals(eraModel(def("mur"), 9), "mur_age5", "no wall model after age 5");
  assertEquals(eraModel(def("hut"), 3), "x");
  for (const id of ["mur", "banc", "fontaine", "street_lamp"]) {
    const models = new Set<string>();
    for (let age = 1; age <= 9; age++) models.add(eraModel(def(id), age));
    assert(models.size >= 3, id);
    for (const m of models) assert(PLACEABLES.some((p) => p.id === m), m);
  }
});

Deno.test("a placed building keeps the age it was built in, through a save", () => {
  const { state } = camp();
  assertEquals(state.placed[0].age, 1);
  state.age = 4;
  assertEquals(parse(serialize(state)).state!.placed[0].age, 1);
});
