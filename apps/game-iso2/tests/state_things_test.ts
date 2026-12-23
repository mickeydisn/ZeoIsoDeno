/** The state of a game as things to draw: a site goes by steps, a depot shows how full it is, the paths join. */
import { assert, assertEquals } from "@std/assert";
import type { BuildDef, GameState, Placed, Rules } from "../../../libs/engine/game/types.ts";
import { pathThings, withRoute } from "../web/js/play/paths.ts";
import { buildingThings } from "../web/js/play/stateThings.ts";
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

Deno.test("a path joins its own family only, a square of path has no hole, a lower piece gets a step", () => {
  const paths = { "0,0": "earth", "1,0": "earth", "0,1": "rail", "1,-1": "belt" } as unknown as GameState["paths"], placed: GameState["placed"] = [];
  const all = pathThings({ paths, placed }, (x) => x); // one level up at each x
  assertEquals(all.map((t) => [t.label, t.dir]), [["path_earth_1", "NE"], ["path_earth_4", "NE"], ["path_earth_step", "SW"], ["path_rail_0", "NE"]]);
  const square = { "0,0": "earth", "1,0": "earth", "0,1": "earth", "1,1": "earth" } as unknown as GameState["paths"];
  assertEquals(new Set(pathThings({ paths: square, placed }).map((t) => t.label)), new Set(["path_earth_fill"]));
  assert(pathThings({ paths: square, placed }, (x) => x).every((t) => t.label !== "path_earth_fill")); // two levels: its steps
});

Deno.test("the path of planks (`true` in a save) has its own pieces, as every kind", () => {
  assertEquals(pathThings({ paths: { "0,0": true, "1,0": true }, placed: [] }).map((t) => t.label), ["path_planks_1", "path_planks_4"]);
});

Deno.test("the line in hand is drawn with the very pieces that are laid", () => {
  const paths = { "0,0": "earth" } as unknown as GameState["paths"], good = [{ x: 1, y: 0 }, { x: 1, y: 1 }], placed: GameState["placed"] = [];
  const route = { good, bad: [], wet: [], links: [], erase: false, kind: "earth", on: () => false } as Parameters<typeof withRoute>[1];
  const laid = { ...paths, "1,0": "earth", "1,1": "earth" } as unknown as GameState["paths"];
  assertEquals(pathThings({ paths: withRoute(paths, route), placed }), pathThings({ paths: laid, placed }));
  assertEquals(withRoute(paths, { ...route!, erase: true }), paths);
});
