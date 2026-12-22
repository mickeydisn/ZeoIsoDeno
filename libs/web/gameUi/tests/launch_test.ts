import { assert, assertEquals } from "jsr:@std/assert@1";
import { duration, launchLines, sourceOf } from "../launch/launchData.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("launch: each need says how much is in and where it comes from", () => {
  const id = rules.items[0].id;
  const r = { ...rules, parts: [], launch: { seconds: 10, needs: [{ id, n: 4 }] } };
  const [line] = launchLines(game(), r);
  assertEquals([line.have, line.need], [0, 4]);
  assert(line.source.length > 0);
});

Deno.test("launch: a repaired part says to find it", () => {
  const r = { ...rules, parts: [{ id: "p", name: "Antenne", age: 1, item: "wood", fixed: "antenne_ok", text: "", distance: [1, 1] as [number, number] }] };
  assert(sourceOf(r, "antenne_ok").includes("Antenne"));
  assertEquals(duration(3900), "1 h 05");
});
