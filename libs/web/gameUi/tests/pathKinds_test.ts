import { assertEquals } from "jsr:@std/assert@1";
import { beltEnds, openKinds } from "../build/pathKinds.ts";
import { camp, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("path tool: rails and belts only when the rules, the age and the research open them", () => {
  const r = structuredClone(rules);
  r.settings.pathKinds.rail = { speed: 2, age: 5 };
  r.settings.pathKinds.belt = { speed: 1, needs: "belts" };
  assertEquals(openKinds(r, 1, []).includes("rail"), false);
  assertEquals(openKinds(r, 5, []).includes("rail"), true);
  assertEquals(openKinds(r, 5, []).includes("belt"), false);
  assertEquals(openKinds(r, 5, ["belts"]).includes("belt"), true);
});

Deno.test("belt: the start and end buildings are named", () => {
  const { state, hut } = camp();
  const at = state.placed.find((p) => p.id === hut)!.cells[0];
  const text = beltEnds(rules, state, at, { x: 400, y: 400 });
  assertEquals(text.startsWith("Départ : ") && text.endsWith("Arrivée : rien"), true);
});
