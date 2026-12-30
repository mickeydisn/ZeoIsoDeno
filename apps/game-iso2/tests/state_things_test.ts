/** The state of a game as things to draw: a site goes by steps, a depot shows how full it is, the paths join. */
import { assert, assertEquals } from "@std/assert";
import type { BuildDef, GameState, Placed, Rules } from "../../../libs/engine/game/types.ts";
import { pathThings } from "../web/js/play/network/paths.ts";
import { withRoute } from "../web/js/play/hand/paths.ts";
import { buildingThing, buildingThings } from "../web/js/play/things/stateThings.ts";
import { JOIN } from "../../../iso-game/protocol/scene.ts";

const rules = {
  builds: [
    { id: "campfire", building: "feu_de_camp", role: "fire", age: 1 },
    { id: "woodpile", building: "tas_de_bois", role: "depot", age: 1, capacity: 60 },
  ] as unknown as BuildDef[],
} as Rules;
const placed = (build: string, more: Partial<Placed> = {}) => ({ id: 7, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], ...more }) as unknown as Placed;
const draw = (p: Placed) => buildingThings({ placed: [p], citizens: [] } as unknown as GameState, rules) as any[];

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

Deno.test("a building shows its stock, then its level, then its lights; its parts move while it works", () => {
  const mill = { id: "mill", building: "moulin_vent", role: "workshop", age: 4 } as unknown as BuildDef, forge = { ...mill, id: "forge", building: "forge" } as BuildDef;
  const [p] = [placed("woodpile", { level: 2, store: [{ id: "wood", n: 60 }] })];
  assertEquals(draw(p)[0].over.map((o: { label: string }) => o.label), ["fill_tas_de_bois_4", "lvl_tas_de_bois_2", "lit_tas_de_bois"]);
  const still = buildingThing(placed("mill"), mill)!, turns = buildingThing(placed("mill"), mill, true)!;
  assertEquals([still.label, still.moves, turns.label, turns.moves], ["bld_moulin_vent", undefined, "bld_moulin_vent", 2.3]);
  assert(buildingThing(placed("forge"), forge, true)!.moves! < 2); // a hammer swings slower than its angle turns
  assertEquals(buildingThing(placed("woodpile"), rules.builds[1], true)!.moves, undefined); // nothing moves on it
});

Deno.test("a path goes on into its neighbours, its end into the building it reaches", () => {
  const s = { bridges: {}, paths: { "1,0": "earth", "2,0": "earth" }, placed: [placed("woodpile")] } as unknown as GameState;
  assertEquals(pathThings(s, { level: () => 0 }).map((t) => [t.id, t.joins]), [["net:1,0", JOIN.NE | JOIN.SW], ["net:2,0", JOIN.SW]]);
});

Deno.test("the line in hand is drawn with the very pieces that are laid, over water as a bridge", () => {
  const flat = { level: () => 0 }, of = (paths: unknown, bridges = {}) => ({ paths, bridges, placed: [] }) as unknown as GameState;
  const paths = { "0,0": "earth" }, good = [{ x: 1, y: 0 }, { x: 1, y: 1 }];
  const route = { good, bad: [], wet: [{ x: 1, y: 1 }], links: [], erase: false, kind: "earth", on: () => false } as Parameters<typeof withRoute>[1];
  const shown = withRoute(of(paths), route), laid = of({ ...paths, "1,0": "earth", "1,1": "earth" }, { "1,1": true });
  assertEquals(pathThings(shown, flat as never), pathThings(laid, flat as never));
  const erased = of(paths);
  assertEquals(withRoute(erased, { ...route!, erase: true }), erased);
  assertEquals(withRoute(erased, { ...route!, bad: [{ x: 2, y: 1 }] }), erased);
});

Deno.test("state things: a sign over the home that no path joins", () => {
  const p = { id: 7, build: "campfire", built: true, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], store: [] };
  const citizens = [{ job: null, home: 7, why: { code: "no_path_home" } }, { job: null, home: 7, why: { code: "no_path_home" } }];
  const signs = (buildingThings({ placed: [p], citizens } as unknown as GameState, rules) as any[]).filter((t) => t.shape === "sign");
  assertEquals(signs.map((t) => [t.id, t.with?.slice(0, 4)]), [["cut-7", "bld_"]]); // shown with its hut, not before
});

Deno.test("a monument of a quarter shows the works of its stage, turned as its block will stand", () => {
  const stages = Array.from({ length: 6 }, () => ({ name: "", cost: [] }));
  const works = { ...rules, builds: [...rules.builds, { id: "lighthouse", name: "Phare", building: "phare", role: "totem", age: 5, stages }] } as unknown as Rules;
  const cells = [0, 1, 2, 3, 4].flatMap((y) => [0, 1, 2, 3, 4].map((x) => ({ x: x + 3, y: y + 2 })));
  const host = placed("fire", { id: 1, x: 1, y: 1, grow: { grown: [[2, 1, 0, 3, -1]], closed: [] } } as unknown as Partial<Placed>);
  const seen = [1, 4, 6].map((stage) => {
    const p = placed("lighthouse", { part: { of: 1, kind: "lighthouse", n: 1 }, built: false, progress: 0, stage, x: 3, y: 2, cells } as Partial<Placed>);
    const { label, dir, w, h } = (buildingThings({ placed: [host, p], citizens: [] } as unknown as GameState, works) as any[]).find((t) => t.id === "bld-7");
    return [label, dir, w, h];
  });
  assertEquals(seen, [1, 4, 6].map((n) => [`stage_phare_${n}`, "SE", 5, 5]));
});
