import { assert, assertEquals } from "jsr:@std/assert@1";
import { nearIds } from "../build/plansWindow.ts";
import { extrasLines } from "../build/extrasInfo.ts";
import { camp, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("capture: only the built buildings near the player", () => {
  const { state, hut } = camp();
  const p = state.placed.find((x) => x.id === hut)!;
  assert(nearIds(state, p).includes(hut));
  assertEquals(nearIds(state, { x: 500, y: 500 }), []);
});

Deno.test("building lines: pole, light and pieces still to bring", () => {
  const { state, hut } = camp();
  const p = state.placed.find((x) => x.id === hut)!;
  const r = structuredClone(rules);
  Object.assign(r.builds.find((b) => b.id === p.build)!, { pole: { radius: 5 }, light: { radius: 4 } });
  const lines = extrasLines(state, r, { ...p, due: [{ id: r.items[0].id, n: 3 }] });
  assertEquals(lines.length, 3);
  assert(lines[2].includes("3 "));
});
