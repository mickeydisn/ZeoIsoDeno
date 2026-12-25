import { assert, assertEquals } from "@std/assert";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { Growings } from "../web/js/play/growings.ts";
import { addUnit, dropUnit, moveUnit } from "../web/js/ui/dialogs/growDialog.ts";

const cfg = { id: "c", startTileOptions: [{ name: "a", variants: [{ assets: [{ key: "house_x" }] }] }], listFaceKey: [], layers: {} } as unknown as BuildingConfig;
const state = (n: number) => ({
  paths: {},
  placed: [{ id: 1, build: "g", x: 0, y: 0, grow: { names: ["a"], grown: Array.from({ length: n }, (_, i) => [i, 0, 0, 0, 0]), closed: [[0, 1, 0, 0, 0]], done: [] } }],
}) as unknown as GameState;

Deno.test("a grown building shows its new tiles one by one, then what closes it", async () => {
  const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", cfg]])));
  const shown = () => g.things()?.[0].things.length;
  g.update(state(1), 0);
  await Promise.resolve();
  await Promise.resolve();
  g.update(state(1), 0.1);
  assertEquals(shown(), 2); // as it is, at once
  g.update(state(4), 0.13);
  assertEquals(shown(), 2); // the closing part set aside: two grown cells
  for (let i = 0; i < 10; i++) g.update(state(4), 0.5);
  assertEquals(shown(), 5);
  assert(g.solids(0.5, 0.5).length > 0);
});

Deno.test("the order keeps the player's order", () => {
  const u = addUnit(addUnit(addUnit([], "a"), "a"), "b");
  assertEquals(u, [{ kind: "a", n: 2 }, { kind: "b", n: 1 }]);
  assertEquals(moveUnit(u, 1, -1), [{ kind: "b", n: 1 }, { kind: "a", n: 2 }]);
  assertEquals(dropUnit(u, 1), [{ kind: "a", n: 2 }]);
});
