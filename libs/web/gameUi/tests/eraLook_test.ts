import { assert, assertEquals } from "jsr:@std/assert";
import { eraModel } from "../build/eraLook.ts";
import { PLACEABLES } from "@iso-game/3d/placeableData.ts";

Deno.test("the wall takes the look of the age, the rest keeps its own", () => {
  assertEquals(eraModel("mur_age1", 3), "mur_age3");
  assertEquals(eraModel("mur_age1", 8), "mur_age5", "no wall model after age 5");
  assertEquals(eraModel("banc", 3), "banc");
  for (let age = 1; age <= 8; age++) assert(PLACEABLES.some((p) => p.id === eraModel("mur_age1", age)));
});
