/**
 * A new citizen takes a bed that a path links to a building that lacks people (the long robot saw a
 * citizen with no way to its post for 30 minutes).
 *
 *   deno test -A libs/engine/game/tests/logement_test.ts
 */
import { assert } from "@std/assert";
import { hamlet, pass, put } from "./hameau.ts";

Deno.test("logement : le nouvel habitant prend un lit relié à un bâtiment qui manque de monde", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6]]);
  const { s: s1, id: farHut } = put(h.s, "hut", 80, -1); // a bed that no path leads from
  const s = structuredClone(s1);
  const i = s.placed.findIndex((p) => p.id === farHut);
  s.placed.unshift(...s.placed.splice(i, 1)); // it comes first in the camp: the old choice would take it
  const after = pass(s, 70);
  assert(after.citizens.length >= 1, "un habitant est arrivé");
  assert(after.citizens[0].home !== farHut, "il ne loge pas dans la hutte sans sentier");
  assert(after.citizens[0].job !== null, "il travaille");
});
