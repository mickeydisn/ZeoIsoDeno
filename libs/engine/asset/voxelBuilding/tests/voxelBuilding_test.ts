import { assert, assertEquals } from "@std/assert";
import type { BuildingConfig, Face, TileDef } from "../../../generator/building/types.ts";
import { configGraph, configKey } from "../../../config/relations.ts";
import { BUILDING_ARCHETYPES } from "../archetypes.ts";
import { checkKit, checkLook, defaultKit, defaultLook, formatKit, formatLook } from "../conf.ts";
import { tileShape, turnPoint } from "../edges.ts";
import { facesTop, planTiles, sliceCount, sliceFaces, SLICE_OVERLAP, tileFaces, type TilePlan } from "../generate.ts";
import { lookDrawing } from "../exports.ts";
import { kitFields } from "../fields.ts";
import { lookSheetRows } from "../sheet.ts";
import { autoStoreys } from "../storeys.ts";
import { suggestLook } from "../suggest.ts";
import type { KitConf, ParamTree } from "../types.ts";

const tile = (name: string, layer: string, face: Face, assets: { key: string; h?: number }[] = []): TileDef => ({
  name, layer, face, weight: 1, allowMove: true, isFrise: false, color: "#000", functions: [],
  variants: assets.length ? [{ weight: 1, assets }] : [],
});

const plan = (kit: KitConf, face: Face, storeys?: number, overrides?: ParamTree): TilePlan => ({
  tile: "T", def: tile("T", "H", face), shape: tileShape(face, "H"), kitName: "k", kit, storeys, variants: 1, overrides,
});

const LOOK = { seed: 3 };
const NO_RANDOM: ParamTree = { wall: { windows: 0, details: 0 }, shade: { faceJitter: 0 } };

Deno.test("edges: outside, door, along, open, none; a notch only without an outside side", () => {
  const corner = tileShape(["H_out", "H_out", "H_r", "H_l"]);
  assertEquals(corner.sides, ["out", "out", "along", "along"]);
  assertEquals(corner.notches, []);
  const inner = tileShape(["H_eq", "H_eq", "H_l", "H_r"]);
  assertEquals(inner.notches, [2]); // between S and W
  assertEquals(tileShape(["CL_in", "CL_out", "CL_outD", null]).sides, ["open", "out", "door", "none"]);
  assertEquals(tileShape(["X", "0_all", "F_l", "F_r"]).sides, ["none", "open", "along", "along"]);
});

Deno.test("every archetype draws something on an outside side, and is deterministic", () => {
  for (const id of BUILDING_ARCHETYPES.keys()) {
    const kit: KitConf = { ...defaultKit(id), params: id === "yard" ? { empty: 0, count: 2 } : {} as ParamTree };
    const p = plan(kit, ["H_out", "H_l", "H_eq", "H_r"]);
    const a = tileFaces(LOOK, p, 0), b = tileFaces(LOOK, p, 0);
    assert(a.length > 0, id);
    assertEquals(JSON.stringify(a), JSON.stringify(b), id);
  }
});

Deno.test("a tile turned with its edges gives the same shape turned (N wall -> E wall)", () => {
  const kit = defaultKit("house");
  const round = (pts: number[][]) => pts.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4).join(",")).sort().join(";");
  const north = tileFaces(LOOK, plan(kit, ["H_out", "H_l", "H_eq", "H_r"], 1, NO_RANDOM), 0);
  const east = tileFaces(LOOK, plan(kit, ["H_r", "H_out", "H_l", "H_eq"], 1, NO_RANDOM), 0);
  assertEquals(round(north.flatMap((f) => f.pts.map((p) => turnPoint(p, 1)))), round(east.flatMap((f) => f.pts)));
});

Deno.test("roofs meet: an inside tile, a wall tile and an inner corner reach the same top", () => {
  const kit = defaultKit("house");
  const top = (face: Face) => facesTop(tileFaces(LOOK, plan(kit, face, 1, NO_RANDOM), 0));
  const inside = top(["H_eq", "H_eq", "H_eq", "H_eq"]);
  assert(Math.abs(inside - (1 + 0.16 + 0.45)) < 1e-6, `inside ${inside}`);
  assert(Math.abs(top(["H_eq", "H_l", "H_out", "H_r"]) - inside) < 1e-6);
  assert(Math.abs(top(["H_eq", "H_eq", "H_l", "H_r"]) - inside) < 1e-6);
  // A single tile: a pyramid, under the cap.
  assert(top(["H_out", "H_out", "H_out", "H_out"]) <= inside + 1e-6);
});

Deno.test("slices: each one in [0, 1 + overlap], together they hold every face", () => {
  const p = plan(defaultKit("house"), ["H_out", "H_out", "H_r", "H_l"], 2);
  const faces = tileFaces(LOOK, p, 0), n = sliceCount(faces);
  assertEquals(n, 3); // 2 storeys + the roof
  let count = 0;
  for (let k = 0; k < n; k++) {
    const s = sliceFaces(faces, k, k === n - 1);
    count += s.length;
    for (const f of s) for (const q of f.pts) assert(q[2] >= -1e-6 && (k === n - 1 || q[2] <= 1 + SLICE_OVERLAP + 1e-6));
  }
  assert(count >= faces.length);
});

Deno.test("storeys auto: the 2D roof level, the top wall + 1, the layer's highest inside", () => {
  const corner = tile("C", "H", ["H_out", "H_out", "H_r", "H_l"], [{ key: "Wall-B_003", h: 0 }, { key: "Wall-A_005", h: 1 }, { key: "Roof-C_005", h: 2 }]);
  const wall = tile("W", "H", ["H_eq", "H_l", "H_out", "H_r"], [{ key: "Wall-B_002", h: 0 }]);
  const inside = tile("I", "H", ["H_eq", "H_eq", "H_eq", "H_eq"], [{ key: "Wall-Cube_001", h: 0 }]);
  const tiles = [corner, wall, inside];
  assertEquals(autoStoreys(corner, tiles), 2);
  assertEquals(autoStoreys(wall, tiles), 1);
  assertEquals(autoStoreys(inside, tiles), 2);
});

const BUILDING = {
  startTileOptions: [],
  listFaceKey: [
    tile("T1", "X", ["X", null, null, null]),
    tile("T6", "F", ["F_out", "F_out", "F_r", "F_l"], [{ key: "Fence-A_001" }]),
    tile("Wall", "H", ["H_eq", "H_l", "H_out", "H_r"], [{ key: "Wall-B_002" }, { key: "Roof-C_000", h: 1 }]),
    tile("In", "H", ["H_eq", "H_eq", "H_eq", "H_eq"], [{ key: "Wall-Cube_001" }]),
  ],
} as unknown as BuildingConfig;

Deno.test("a suggested look: kits by layer family, rows and labels, the game's drawing", () => {
  const look = suggestLook("b", BUILDING, { house: "h", fence: "f" });
  assertEquals(Object.keys(look.layers).sort(), ["F", "H"]);
  assertEquals(look.layers.H.storeys, "auto");
  const kits = { h: defaultKit("house"), f: defaultKit("fence") };
  const { plans, problems } = planTiles(look, BUILDING, kits);
  assertEquals(problems, []);
  assertEquals(plans.map((p) => p.tile), ["T6", "Wall", "In"]);
  const { rows } = lookSheetRows("b", look, BUILDING, kits);
  assert(rows.some((r) => r.label === "vb_b_Wall_0_1"), rows.map((r) => r.label).join());
  const drawing = lookDrawing(rows);
  assertEquals(drawing.Wall[0].assets.map((a) => a.h), [0, 1]);
  assertEquals(drawing.In[0].assets.map((a) => a.h), [1]); // the inside tile: only its roof, at level 1
});

Deno.test("formats are stable and checks catch mistakes", () => {
  const kit = { ...defaultKit("fence"), params: { kind: "mesh", post: { w: [0.05, 0.08] } } as ParamTree };
  const text = formatKit(checkKit(kit).conf);
  assertEquals(formatKit(checkKit(JSON.parse(text)).conf), text);
  assert(checkKit({ ...kit, params: { nope: 1 } }).problems.length > 0);
  const look = { ...defaultLook("shed_a"), layers: { H: { kit: "h", storeys: "auto" as const } }, tiles: { In: { skip: true } } };
  const lt = formatLook(checkLook(look).conf);
  assertEquals(formatLook(checkLook(JSON.parse(lt)).conf), lt);
  assert(checkLook({ ...look, layers: { H: { kit: "h", variants: 99 } } }).problems.length > 0);
  assert(kitFields("house").some((g) => g.key === "roof"));
});

Deno.test("relations: a look reads its kits, their env models and its building", () => {
  const g = configGraph([
    { domain: "asset-voxel-model", name: "wheat", value: {} },
    { domain: "asset-voxel-kit", name: "yard", value: { params: { items: "barrel,env:wheat" } } },
    { domain: "asset-voxel-kit", name: "other", value: {} },
    { domain: "generator-building", name: "shed_a", value: { listFaceKey: [] } },
    { domain: "asset-voxel-building", name: "shed_a", value: { building: "shed_a", layers: { "0": { kit: "yard" } } } },
    { domain: "asset-composer", name: "voxel-building", value: { folder: "img", input_path: "asset-gen/voxel-building", output_path: "asset-opti/voxel-building", groups: [] } },
  ]);
  const look = configKey("asset-voxel-building", "shed_a");
  assertEquals(g.upstream(look).sort(), ["asset-voxel-kit/yard", "asset-voxel-model/wheat", "generator-building/shed_a"]);
  assert(g.impact(configKey("generator-building", "shed_a")).includes(look));
  assert(g.downstream(look).includes(configKey("asset-composer", "voxel-building")));
});

Deno.test("timber details: off by default (same drawing), each one adds its own parts inside the tile", () => {
  const kit = defaultKit("house");
  const face: Face = ["H_out", "H_l", "H_eq", "H_r"];
  const wall = { windows: 0.5, panels: 3 };
  const faces = (over: ParamTree) => tileFaces(LOOK, plan(kit, face, 2, { wall: { ...wall, ...over } }), 0);
  const off = faces({});
  assertEquals(JSON.stringify(faces({ brace: 0, panes: 0, joists: 0, lit: 0 })), JSON.stringify(off));
  for (const [name, v] of [["brace", 1], ["panes", 2], ["joists", 4]] as const) {
    const on = faces({ [name]: v });
    assert(on.length > off.length, name);
    for (const f of on) for (const p of f.pts) assert(Math.abs(p[0]) <= 0.6 && p[1] >= -0.65 && p[2] >= -1e-6, `${name} ${p}`);
  }
  assertEquals(faces({ lit: 1 }).length, off.length); // the same windows, another colour
  assert(kitFields("house").some((g) => JSON.stringify(g).includes("brace")));
});

Deno.test("yard props: every name draws something that stands on the ground, inside its tile", () => {
  for (const items of ["barrel", "crate", "tank", "campfire", "workbench", "woodpile", "slab", "rack", "sticks", "bones"]) {
    const kit: KitConf = { ...defaultKit("yard"), params: { items, count: 1, empty: 0, spread: 0, scale: 1 } as ParamTree };
    const faces = tileFaces(LOOK, plan(kit, ["H_eq", "H_eq", "H_eq", "H_eq"]), 0);
    assert(faces.length > 0, items);
    for (const f of faces) for (const p of f.pts) assert(Math.abs(p[0]) <= 0.5 && Math.abs(p[1]) <= 0.5 && p[2] >= -0.02, `${items} ${p}`);
  }
});

Deno.test("huts: a doorway on the door side, above the ground, both kinds", () => {
  for (const kind of ["dome", "tipi"]) {
    const kit: KitConf = { ...defaultKit("hut"), params: { kind } as ParamTree };
    const faces = tileFaces(LOOK, plan(kit, ["H_outD", "H_out", "H_out", "H_out"]), 0);
    assert(faces.length > 100, kind);
    for (const f of faces) for (const p of f.pts) assert(Math.hypot(p[0], p[1]) <= 0.9 && p[2] >= -0.06, `${kind} ${p}`);
    const dark = faces.filter((f) => f.color[0] < 0.13);
    assert(dark.length > 0 && dark.every((f) => f.pts.every((p) => p[1] <= 0.02)), `${kind}: the doorway is on the N side`);
  }
});

Deno.test("materials: a kit's, over its archetype's; kept by the format; unknown ones refused", () => {
  const raw = { ...defaultKit("house"), materials: { wall: "plaster", roof: "tiles" } };
  const { conf, problems } = checkKit(raw);
  assertEquals(problems, []);
  assertEquals(checkKit(JSON.parse(formatKit(conf))).conf.materials, { wall: "plaster", roof: "tiles" });
  const faces = tileFaces(LOOK, plan(conf, ["H_out", "H_l", "H_eq", "H_r"], 1, NO_RANDOM), 0);
  assert(faces.some((f) => f.material === "plaster") && faces.some((f) => f.material === undefined));
  assert(tileFaces(LOOK, plan(defaultKit("hut"), ["H_outD", "H_out", "H_out", "H_out"]), 0).some((f) => f.material === "hide"));
  assert(checkKit({ ...raw, materials: { wall: "cheese" } }).problems.length > 0);
  assert(!formatKit(defaultKit("house")).includes("materials")); // a kit without them keeps its file
});
