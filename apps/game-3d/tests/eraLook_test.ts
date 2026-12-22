import { assert, assertEquals } from "jsr:@std/assert";
import { eraModel } from "../../../libs/web/gameUi/build/eraLook.ts";

Deno.test("the wall takes the look of the age, the rest keeps its own", () => {
  assertEquals(eraModel("mur_age1", 3), "mur_age3");
  assertEquals(eraModel("mur_age1", 8), "mur_age5", "no wall model after age 5");
  assertEquals(eraModel("banc", 3), "banc");
  const models = new URL("../../../iso-config/batiments-posables/buildings/", import.meta.url);
  for (let age = 1; age <= 9; age++) assert(Deno.statSync(new URL(`${eraModel("mur_age1", age)}.json`, models)).isFile);
});
