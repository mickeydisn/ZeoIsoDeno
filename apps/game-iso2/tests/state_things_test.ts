/** The state of a game as things to draw: a site goes by steps, a depot shows how full it is, the paths join. */
import { assertEquals } from "@std/assert";
import type { BuildDef, GameState, Placed, Rules } from "../../../libs/engine/game/types.ts";
import { buildingThings, pathThings } from "../web/js/play/stateThings.ts";
import { JOIN } from "../../../iso-game/protocol/scene.ts";

const rules = {
  builds: [
    { id: "campfire", building: "feu_de_camp", role: "fire", age: 1 },
    { id: "woodpile", building: "tas_de_bois", role: "depot", age: 1, capacity: 60 },
  ] as unknown as BuildDef[],
} as Rules;
const placed = (build: string, more: Partial<Placed> = {}) => ({ id: 7, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], ...more }) as unknown as Placed;
const draw = (p: Placed) => buildingThings({ placed: [p] } as unknown as GameState, rules) as any[];

Deno.test("a site grows by steps with its bar, a built fire burns", () => {
  assertEquals(draw(placed("campfire", { built: false, progress: 0 })).map((t) => t.label), ["site_1_0"]);
  const half = draw(placed("campfire", { built: false, progress: 0.5 }));
  assertEquals([half[0].label, half[1].shape, half[1].value], ["site_1_2", "bar", 0.5]);
  assertEquals(draw(placed("campfire")).map((t) => t.label), ["bld_feu_de_camp", "fx_fire"]);
});

Deno.test("a depot shows its load by quarters", () => {
  const loads = (n: number) => draw(placed("woodpile", { store: [{ id: "wood", n }] }))[0].over.map((o: { label: string }) => o.label);
  assertEquals([loads(0), loads(30)], [["lit_tas_de_bois"], ["fill_tas_de_bois_2", "lit_tas_de_bois"]]);
});

Deno.test("a path goes on into its neighbours, its end into the building it reaches", () => {
  const s = { paths: { "1,0": "earth", "2,0": "earth" }, placed: [placed("woodpile")] } as unknown as GameState;
  assertEquals(pathThings(s).map((t) => [t.id, t.joins]), [["path-1,0", JOIN.NE | JOIN.SW], ["path-2,0", JOIN.SW]]);
});
