/** The faceted man: one switch puts him on, he stays light, whole and dressed, the other trades keep their look. */
import { assert, assertEquals } from "@std/assert";
import { facetPerson } from "../character/people/facet/figure.ts";
import { PEOPLE_STYLE, wearsFacets } from "../character/people/facet/style.ts";
import { outfit, type Parts } from "../character/people/outfit.ts";
import type { People } from "../character/people/load.ts";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";

const read = async (file: string) => JSON.parse(await Deno.readTextFile(new URL(`../../../${PEOPLE_DIR}/${file}`, import.meta.url)));
const parts: Parts = await read("parts.json"), file = await read("people.json");
const him = { sex: "male", trade: "none", age: 1, v: 0 } as const;

Deno.test("only the man without a trade wears the facets, and one switch takes them off", () => {
  // (the painted man comes before them while his own switch is on)
  PEOPLE_STYLE.sheet = false;
  assert(wearsFacets(him));
  assert(!wearsFacets({ ...him, sex: "female" }) && !wearsFacets({ ...him, trade: "miner" }));
  assertEquals(outfit(parts, him).posed, "male facet upright");
  PEOPLE_STYLE.facets = false;
  assert(!wearsFacets(him) && wearsFacets({ ...him, facet: true }));
  PEOPLE_STYLE.facets = true;
  PEOPLE_STYLE.sheet = true;
});

Deno.test("the faceted man is light, and every point follows the skeleton", () => {
  const g = facetPerson({ file } as People, him);
  const kind = g.getAttribute("aKind"), weight = g.getAttribute("aWeight"), colour = g.getAttribute("color");
  let seen = 0;
  for (let i = 0; i < kind.count; i++) {
    // (the log and the sack he carries at times are apart)
    if (kind.getX(i) === 0) seen++;
    assert(Math.abs(weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i) - 1) < 1e-6);
    assert(colour.getX(i) <= 1 && colour.getZ(i) >= 0);
  }
  console.log("faceted man:", seen / 3, "triangles");
  assert(seen / 3 >= 900 && seen / 3 <= 1800, `${seen / 3} triangles`);
});
