import { assert, assertEquals } from "@std/assert";
import { checkKit } from "../../voxelBuilding/conf.ts";
import { formatKit } from "../../voxelBuilding/conf.ts";
import { colorSets, kit2dName } from "../../voxelBuilding/relations.ts";
import { assembleBuilding, coverOf } from "../assemble/assemble.ts";
import { checkBuilding, checkGraph, checkKit2d, formatBuilding, formatGraph, formatKit2d } from "../assemble/conf.ts";
import { pieceFace, pieceOf, PIECES, turnAsset } from "../assemble/pieces.ts";
import { splitBuilding } from "../assemble/split.ts";
import type { BuildingGraph, BuildingKit, BuildingRecipe } from "../assemble/types.ts";
import { FILES, LIBRARY } from "./buildings.ts";

Deno.test("pieces: each one is found back, whichever way it is turned", () => {
  for (const p of PIECES) {
    const face = pieceFace(p.id);
    assertEquals(pieceOf(face), { id: p.id, turn: 0 });
    for (let r = 1; r < 4; r++) assertEquals(pieceOf([0, 1, 2, 3].map((s) => face[(s - r + 4) % 4]) as never)?.id, p.id);
  }
  assertEquals(pieceOf([null, null, null, null]), null);
});

Deno.test("turnAsset: a picture turned and turned back", () => {
  const a = { key: "k", keyR: 3, h: 1, off: { x: 1, y: 0 } };
  for (let r = 0; r < 4; r++) assertEquals(turnAsset(turnAsset(a, r), -r), a);
});

const graph = checkGraph({
  version: 1, name: "g", description: "", layerColor: { H: "#ffffff" }, edgeColor: {}, edgeFactor: {}, phases: [], faceLinks: [],
  startTileOptions: [],
  listFaceKey: [
    { name: "WallSouth", layer: "H", face: ["H_l", "H_eq", "H_r", "H_out"], weight: 1, allowMove: true, isFrise: true, functions: [] },
    { name: "WallWest", layer: "H", face: ["H_eq", "H_r", "H_out", "H_l"], weight: 5, allowMove: true, isFrise: true, functions: [] },
  ],
}).conf as BuildingGraph;
const kit: BuildingKit = { version: 1, role: "house", description: "", pieces: { wall: { variants: [{ weight: 1, assets: [{ key: "wall", keyR: 0, h: 0 }] }] } } };
const recipe: BuildingRecipe = { version: 1, name: "b", description: "", graph: "g", growth: { phases: [], weights: { WallWest: 9 } }, layers: { H: { kit: "k", tint: "#H20" } } };
const parts = { graphs: { g: graph }, kits: { k: kit }, kits3d: {} };

Deno.test("assemble: one piece draws every tile of its shape, turned with it", () => {
  const { config, problems } = assembleBuilding("b", recipe, parts);
  assertEquals(problems, []);
  const [south, west] = config!.listFaceKey;
  assertEquals([south.variants![0].assets[0].keyR, west.variants![0].assets[0].keyR], [0, 3]);
  assertEquals([south.weight, west.weight], [1, 9]);
  assertEquals(config!.layerTint, { H: "#H20" });
});

Deno.test("assemble: a tile the building draws itself wins; what is missing is told", () => {
  const own = { ...recipe, tiles: { WallWest: { draw: { variants: [] } }, Nope: { draw: { variants: [] } } }, layers: { H: { kit: "gone" }, Z: { kit: "k" } } };
  const { config, problems } = assembleBuilding("b", own, parts);
  assertEquals(config!.listFaceKey.map((t) => t.variants!.length), [0, 0]);
  assertEquals(problems.length, 3);
});

Deno.test("full 3D: every layer drawn in 2D has a 3D kit", () => {
  assertEquals(coverOf(recipe, parts), { layers: [{ layer: "H", in2d: true, in3d: false }], full3d: false, missing3d: ["H"] });
  const kits3d = { house: checkKit({ version: 1, archetype: "house", params: {} }).conf };
  assert(coverOf({ ...recipe, layers: { H: { kit3d: { kit: "house" } } } }, { ...parts, kits3d }).full3d);
});

Deno.test("a 3D kit on a layer: the 2D game draws its 2D version, as high; it cannot wear other pictures", () => {
  const pictures = [0, 1, 2].map((h) => ({ key: `s${h}`, keyR: 0, h }));
  const kits = { "3d-house": { version: 1, role: "house", description: "", from: { kit: "house" }, levels: 2, pieces: { wall: { variants: [{ weight: 1, assets: pictures }] } } } as BuildingKit };
  const kits3d = { house: checkKit({ version: 1, archetype: "house", params: {} }).conf };
  const drawn = (storeys?: number) =>
    assembleBuilding("b", { ...recipe, layers: { H: { kit3d: { kit: "house", ...(storeys ? { storeys } : {}) } } } }, { ...parts, kits, kits3d }).config!.listFaceKey[0].variants![0].assets.map((a) => `${a.key}@${a.h}`);
  assertEquals([drawn(), drawn(2), drawn(4)], [["s0@0", "s2@1"], ["s0@0", "s1@1", "s2@2"], ["s0@0", "s1@1", "s1@2", "s1@3", "s2@4"]]);
  assertEquals(checkBuilding({ ...recipe, layers: { H: { kit: "k", kit3d: { kit: "house" } } } }).problems.length, 1);
});

Deno.test("iso-config: every 3D kit has its 2D version in each of its colours, and every house kit a door", () => {
  const { kits, kits3d } = LIBRARY.parts;
  for (const [name, k] of Object.entries(kits3d)) {
    for (const c of colorSets(k)) assertEquals(kits[kit2dName(name, c)]?.from?.kit, name, `${name}, ${c}`);
  }
  for (const [name, k] of Object.entries(kits)) if (k.role === "house") assert(k.pieces.door?.variants.length, `${name}: no door`);
});

Deno.test("iso-config: every graph, kit and building is valid, complete, and has its exact text", () => {
  assertEquals(LIBRARY.problems, []);
  assert(Object.keys(LIBRARY.configs).length >= 74);
  const same = <T>(raw: Record<string, unknown>, check: (v: unknown) => { conf: T }, format: (c: T) => string) => {
    for (const [name, v] of Object.entries(raw)) assertEquals(JSON.parse(format(check(v).conf)), v, name);
  };
  same(FILES.graphs, checkGraph, formatGraph);
  same(FILES.kits, checkKit2d, formatKit2d);
  same(FILES.kits3d, checkKit, formatKit);
  same(FILES.buildings, checkBuilding, formatBuilding);
});

Deno.test("iso-config: a building in the game has something to draw, and a variant has its building", () => {
  for (const [name, b] of Object.entries(LIBRARY.recipes)) {
    if (b.game) assert(coverOf(b, LIBRARY.parts).layers.some((l) => l.in2d), `${name}: nothing drawn`);
    if (b.variantOf) assert(LIBRARY.recipes[b.variantOf], `${name}: variant of a building that is not there`);
  }
});

Deno.test("split: a real building taken apart uses its graph and kits again, and gives the same building", () => {
  for (const name of ["cottage_a", "bastion_d", "cabane_a", "homestead_a"]) {
    const { graphs, kits, recipe } = splitBuilding(name, LIBRARY.configs[name], LIBRARY.parts);
    assertEquals([Object.keys(graphs), recipe.graph], [[], LIBRARY.recipes[name].graph], name);
    const again = assembleBuilding(name, recipe, { ...LIBRARY.parts, kits: { ...LIBRARY.parts.kits, ...kits } });
    assertEquals([again.problems, again.config], [[], LIBRARY.configs[name]], name);
    // a building of 3D looks brings no new kit, its two storeys houses included
    if (name === "bastion_d") assertEquals(Object.keys(kits), [], name);
  }
});
