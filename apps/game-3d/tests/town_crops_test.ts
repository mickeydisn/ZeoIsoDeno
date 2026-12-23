/** The fields through all their stages, the ground, the port: built without a browser. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { CROP_STAGES, cropStage } from "@iso-engine/game/crops.ts";
import { findPort } from "@iso-engine/game/townPlan.ts";
import { cropGeometry } from "../web/crops.ts";
import { groundGeometry } from "../web/townGround.ts";
import { CALL, callAt } from "../web/townPort.ts";

Deno.test("a field goes through all its stages and each one can be drawn", () => {
  const seen = new Set(Array.from({ length: 10 }, (_, i) => cropStage(i * 300, 10, 0)));
  assertEquals(seen.size, CROP_STAGES.length);
  for (const stage of CROP_STAGES) {
    for (const garden of [false, true]) {
      const g = cropGeometry([{ x: 0, y: 0, w: 5, h: 4, stage, garden }], () => 0);
      const p = g.getAttribute("position");
      assert(p.count > 0 && p.count / 3 < 9000, `${stage}: ${p.count / 3} triangles`);
      assert([...p.array].every(Number.isFinite));
    }
  }
});

Deno.test("the ground of a place is soft at its edge, with or without cobbles", () => {
  for (const cobbles of [false, true]) {
    const g = groundGeometry({ paving: { "0,0": true, "1,0": true }, cobbles, street: { z: 0, half: 1 } }, () => 0);
    const c = g.getAttribute("color");
    assertEquals(c.itemSize, 4);
    assert([...c.array].every(Number.isFinite));
    assert(c.count > 100);
  }
});

Deno.test("a town by the sea has a port, a pond is not enough", () => {
  assertEquals(findPort({ x: 0, y: 0 }, (_x, y) => y >= 10), { x: 0, y: 10, dx: 0, dy: 1 });
  assertEquals(findPort({ x: 0, y: 0 }, (x, y) => x === 0 && y === 10), undefined);
});

Deno.test("the boat comes, lies at the quay, leaves and comes back", () => {
  assert(callAt(0).out > 8);
  assert(callAt(CALL.come + 1).lying);
  assert(callAt(CALL.come + CALL.lie + CALL.go - 1).leaving);
  assertEquals(callAt(CALL.come + CALL.lie + CALL.go + 1).seen, false);
});
