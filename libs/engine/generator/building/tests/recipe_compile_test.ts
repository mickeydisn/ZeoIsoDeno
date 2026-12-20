/**
 * Recipe compiler, step 1 (no rules): a recipe with today's modules must give the same
 * relation as the hand-made configs: same faces (up to rotation), same links.
 *
 *   deno test --allow-read libs/engine/generator/building/tests/recipe_compile_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { compileRecipe, STRICT_CLOSE } from "../recipe/compile.ts";
import { auditLayout, auditRecipe, auditText } from "../recipe/audit.ts";
import { checkGraph } from "../config/graphCheck.ts";
import type { BuildingConfig, Face } from "../types.ts";
import type { Recipe } from "../recipe/types.ts";
import { canFillRect, smallestRects } from "../recipe/feasible.ts";
import { AXIS_VALUES, type Axes, axesText, recipeFromAxes } from "../recipe/axes.ts";
import { pairwiseAxes } from "../recipe/pairwise.ts";
import { type Catalogue, catalogueRecipes, lookName } from "../recipe/catalogue.ts";
import { generateWithRetries, withSteps } from "../place.ts";
import { sideKind, tileShape } from "../../../asset/voxelBuilding/edges.ts";
import { baseEdgeType } from "../config/labels.ts";
import { edgeColor } from "../config/colors.ts";
import { mineLooks, roleOf } from "../recipe/mine.ts";
import { applyTheme, type Roles, type Theme } from "../recipe/theme.ts";

const dir = new URL("../../../../../iso-config/generator-building/", import.meta.url);
const load = (name: string): BuildingConfig => JSON.parse(Deno.readTextFileSync(new URL(`${name}.json`, dir)));

/** A face up to rotation: the smallest of its 4 turns. */
const canon = (f: Face) => {
  const turns = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((i) => f[(i + r) % 4] ?? "·").join(" "));
  return turns.sort()[0];
};
const faces = (c: BuildingConfig) => c.listFaceKey.map((t) => canon(t.face)).sort();
const links = (c: BuildingConfig) => c.faceLinks.map(([a, b]) => [a, b].sort().join(" <> ")).sort();

const PHASES: Recipe["phases"] = [
  { kind: "grow", count: 30, target: "H", bias: "reach", targetFirst: true },
  { kind: "close", maxSteps: 300, select: "nearestToNull", margin: 2, repairs: 50 },
];

Deno.test("recipe: ground + house = _preset-house (faces and links)", () => {
  const { config, report } = compileRecipe({
    id: "t",
    name: "t",
    modules: [{ kind: "ground" }, { kind: "house" }],
    phases: PHASES,
  });
  const preset = load("_preset-house");
  assertEquals(faces(config), faces(preset));
  assertEquals(links(config), links(preset));
  assertEquals(report.dead, []);
});

Deno.test("recipe: fence + yard + house + tunnel + props = homestead_a (faces and links)", () => {
  const { config, report } = compileRecipe({
    id: "t",
    name: "t",
    modules: [
      { kind: "ground" },
      { kind: "fences", rings: 1 },
      { kind: "yard" },
      { kind: "tunnel" },
      { kind: "props" },
      { kind: "house" },
    ],
    phases: PHASES,
  });
  const home = load("homestead_a");
  assertEquals(faces(config), faces(home));
  assertEquals(links(config), links(home));
  assertEquals(report.dead, []);
  assertEquals(checkGraph(config).filter((i) => i.level === "error"), []);
});

Deno.test("recipe: nested fence rings link ring to ring", () => {
  const { config } = compileRecipe({
    id: "t",
    name: "t",
    modules: [{ kind: "ground" }, { kind: "fences", rings: 3 }, { kind: "yard" }, { kind: "house" }],
    phases: PHASES,
  });
  const l = links(config);
  for (const pair of ["F_out <> X","F2_out <> F_in", "F2_in <> F3_out", "F3_in <> FP_out"]) {
    assert(l.includes(pair), `missing ${pair} in ${l.join(", ")}`);
  }
  assert(!l.includes("FP_out <> F_in"), "the yard must sit in the innermost ring");
});

Deno.test("recipe: unknown rule and bad container are refused", () => {
  let error = "";
  try {
    compileRecipe({ id: "t", name: "t", modules: [{ kind: "ground" }], rules: ["nope"], phases: PHASES });
  } catch (e) {
    error = (e as Error).message;
  }
  assert(error.includes("unknown rule nope"));
  error = "";
  try {
    compileRecipe({ id: "t", name: "t", modules: [{ kind: "ground" }, { kind: "house", in: "FP" }], phases: PHASES });
  } catch (e) {
    error = (e as Error).message;
  }
  assert(error.includes("no container FP"));
});

// ---- step 2: rules ----

const houseOnly = (rules: string[]) =>
  compileRecipe({ id: "t", name: "t", modules: [{ kind: "ground" }, { kind: "house" }], rules, phases: PHASES });

Deno.test("rules: without rules a 2x2 house closes", () => {
  const { config } = houseOnly([]);
  assert(canFillRect(config, "H", 2, 2));
});

Deno.test("rules: noCornerCorner forbids walls 2 tiles long, splits only the corner labels", () => {
  const { config, report } = houseOnly(["noCornerCorner"]);
  assertEquals(report.dead, []);
  assertEquals(checkGraph(config).filter((i) => i.level === "error"), []);
  assert(!canFillRect(config, "H", 2, 2));
  assert(!canFillRect(config, "H", 2, 5));
  assert(canFillRect(config, "H", 3, 3));
  assertEquals(smallestRects(config, "H"), [[3, 3]]);
  const corner = config.listFaceKey.find((t) => t.name === "HouseCorner")!;
  assertEquals(corner.face, ["H_out", "H_out", "H_r-corner", "H_l-corner"]);
  const l = links(config);
  assert(!l.includes("H_l-corner <> H_r-corner"), "corner meets corner");
  assert(l.includes("H_l <> H_r-corner") && l.includes("H_l-corner <> H_r"), "corner meets wall");
});

Deno.test("rules: doorNotAtCorner needs a side of 5 for a door; doorNotAtDoor keeps doors apart", () => {
  const { config, report } = houseOnly(["noCornerCorner", "doorNotAtCorner"]);
  assertEquals(report.dead, []);
  const door = { require: "HouseWallDoor" };
  assert(canFillRect(config, "H", 3, 3), "a house without a door still closes");
  assert(!canFillRect(config, "H", 3, 3, door));
  assert(!canFillRect(config, "H", 4, 4, door));
  assertEquals(smallestRects(config, "H", 6, door), [[3, 5]]);
  // Without the rule, a door fits on a 3-tile side.
  assert(canFillRect(houseOnly(["noCornerCorner"]).config, "H", 3, 3, door));

  const apart = houseOnly(["doorNotAtDoor"]).config;
  const l = links(apart);
  assert(!l.some((p) => p.split(" <> ").every((x) => x.endsWith("-door"))), `door meets door: ${l.join(", ")}`);
});

Deno.test("rules: fenceNoCornerCorner splits the ring labels only", () => {
  const { config } = compileRecipe({
    id: "t",
    name: "t",
    modules: [{ kind: "ground" }, { kind: "fences", rings: 1 }, { kind: "yard" }, { kind: "house" }],
    rules: ["fenceNoCornerCorner"],
    phases: PHASES,
  });
  const labels = new Set(config.listFaceKey.flatMap((t) => t.face));
  assert(labels.has("F_l-corner") && labels.has("FP_l-corner"));
  assert(labels.has("H_l") && !labels.has("H_l-corner"));
});

// ---- step 3: audit ----

const COTTAGE: Recipe = {
  id: "cottage",
  name: "Cottage",
  modules: [{ kind: "ground" }, { kind: "fences", rings: 1 }, { kind: "yard" }, { kind: "props" }, { kind: "house" }],
  rules: ["noCornerCorner", "doorNotAtCorner"],
  phases: [
    { kind: "grow", count: 30, target: "H", bias: "reach", targetFirst: true },
    { kind: "grow", count: 30, target: "FP", bias: "radial", targetFirst: false },
    STRICT_CLOSE,
  ],
  sizes: [{ name: "small", grow: 36 }, { name: "medium", grow: 60 }, { name: "large", grow: 96 }],
};

Deno.test("audit: the strict cottage passes (no violation, no unresolved cell, a house every time)", () => {
  const a = auditRecipe(COTTAGE, { seeds: 12 });
  assert(a.pass, auditText(a));
  assertEquals([a.violations, a.linkErrors, a.mismatches], [0, 0, 0]);
});

Deno.test("audit: finds the violations of a layout compiled without its rules", () => {
  const free = compileRecipe({ ...COTTAGE, rules: [] });
  const a = auditLayout(free.config, { ...free.report, rules: ["noCornerCorner", "doorNotAtCorner"] }, { seeds: 6 });
  assert(!a.pass && a.violations > 0, auditText(a));
  assert(a.examples.some((v) => v.what === "rule noCornerCorner"));
});

Deno.test("close phase: repairRadius is kept by normalize (1..8), absent by default", () => {
  const { config } = compileRecipe(COTTAGE);
  const close = config.phases.find((p) => p.kind === "close")!;
  assertEquals(close.kind === "close" && close.repairRadius, 6);
  const plain = compileRecipe({ ...COTTAGE, phases: [{ kind: "close", maxSteps: 10, select: "nearestToNull" }] }).config;
  assert(!("repairRadius" in plain.phases[0]));
});

// ---- step 4: storeys, gates, tunnel connections ----

const YARD: Recipe["modules"] = [{ kind: "ground" }, { kind: "fences", rings: 1 }, { kind: "yard" }, { kind: "props" }];
const build = (modules: Recipe["modules"], rules: string[] = []) => compileRecipe({ id: "t", name: "t", modules, rules, phases: PHASES });
const faceOf = (c: BuildingConfig, name: string) => c.listFaceKey.find((t) => t.name === name)?.face;

Deno.test("storeys: a core grows in the house's inside, without doors", () => {
  const { config, report } = build([...YARD, { kind: "house" }, { kind: "house", layer: "H2", storeys: 2, in: "H" }]);
  const l = links(config);
  assert(l.includes("H2_out <> H_eq"), l.join(", "));
  assert(!l.some((p) => p.includes("H2_out <> FP")), "the core must not reach the yard");
  assertEquals(faceOf(config, "HouseH2WallDoor"), undefined);
  assertEquals(report.layers.find((x) => x.id === "H2")?.storeys, 2);
});

Deno.test("storeys: a wing's walls lean on the house's walls, not on its doors", () => {
  const { config } = build([...YARD, { kind: "house" }, { kind: "house", layer: "H2", storeys: 2, touch: ["H"] }]);
  const l = links(config);
  assert(l.includes("H2_out <> H_out") && l.includes("FP_in <> H2_out"), l.join(", "));
  assert(!l.some((p) => /H2_out <> H_outD|H2_outD <> H_out/.test(p)));
  let error = "";
  try {
    build([...YARD, { kind: "house" }, { kind: "house", layer: "H2", touch: ["FP"] }]);
  } catch (e) {
    error = (e as Error).message;
  }
  assert(error.includes("not a house layer"));
});

Deno.test("fences: gates are an outD side of the ring; gate rules split the gate labels", () => {
  const { config } = build([{ kind: "ground" }, { kind: "fences", rings: 2, gates: [2] }, { kind: "yard" }, { kind: "house" }], [
    "gateNotAtCorner",
  ]);
  assertEquals(faceOf(config, "FenceGate"), undefined);
  assertEquals(faceOf(config, "Fence2Gate"), ["F2_in", "F2_l-gate", "F2_outD", "F2_r-gate"]);
  assert(links(config).includes("F2_outD <> F_in"));
});

Deno.test("tunnels: connect none / door / dock / both", () => {
  const mods = (connect: "none" | "door" | "dock" | "both") => [...YARD, { kind: "house" as const }, { kind: "tunnel" as const, connect }];
  const none = links(build(mods("none")).config);
  assert(none.includes("CL_outD <> FP_in") && !none.some((p) => p.includes("CL_outD <> H")));

  const door = links(build(mods("door")).config);
  assert(door.includes("CL_outD <> H_outD"), door.join(", "));
  assert(!door.includes("CL_outD <> FP_in"), "door: tunnel ends only on houses");
  assert(door.includes("FP_in <> H_outD"), "house doors still open on the yard");

  const both = links(build(mods("both")).config);
  assert(both.includes("CL_outD <> H_outD") && both.includes("CL_outD <> FP_in"));

  const { config, report } = build(mods("dock"), ["doorNotAtCorner"]);
  const dock = links(config);
  const dockFace = faceOf(config, "HouseWallDock")!;
  assertEquals(dockFace[2], "H_outD-dock");
  assert(dock.includes("CL_outD <> H_outD-dock"), dock.join(", "));
  assertEquals(dock.filter((p) => p.includes("H_outD-dock")).length, 1, "a dock opens on a tunnel end only");
  assert(dock.includes("FP_in <> H_outD"), "the house door stays a yard door");
  assertEquals(report.dead, []);
});

Deno.test("tunnels: refuse a door connection to a house without doors", () => {
  let error = "";
  try {
    build([...YARD, { kind: "house", doors: false }, { kind: "tunnel", connect: "door" }]);
  } catch (e) {
    error = (e as Error).message;
  }
  assert(error.includes("has no door"));
});

Deno.test("audit: wing + tunnel dock, strict rules: no violation, tunnels on houses", () => {
  const a = auditRecipe({
    id: "probe",
    name: "probe",
    modules: [...YARD, { kind: "house", weights: { dock: 80 } }, { kind: "house", layer: "H2", storeys: 2, touch: ["H"] }, {
      kind: "tunnel",
      connect: "dock",
      weights: { end: 80, dock: 80 },
    }],
    rules: ["noCornerCorner", "doorNotAtCorner"],
    phases: [
      { kind: "grow", count: 25, target: "H", bias: "reach", targetFirst: true },
      { kind: "grow", count: 15, target: "H2", bias: "reach", targetFirst: true },
      { kind: "grow", count: 25, target: "CL", bias: "focus", targetFirst: true },
      STRICT_CLOSE,
    ],
    sizes: [{ name: "medium", grow: 90 }],
  }, { seeds: 8, touch: [["CL", "H"]] });
  assertEquals([a.violations, a.linkErrors, a.mismatches], [0, 0, 0], auditText(a));
});

// ---- step 5: axes, all pairs, catalogue, start tile, retries ----

Deno.test("pairwise: every pair of axis values appears, gates only with fences", () => {
  const list = pairwiseAxes();
  assert(list.length < 40, `${list.length} sets`);
  const keys = Object.keys(AXIS_VALUES) as (keyof Axes)[];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      for (const vi of AXIS_VALUES[keys[i]]) {
        for (const vj of AXIS_VALUES[keys[j]]) {
          const ok = list.some((a) => a[keys[i]] === vi && a[keys[j]] === vj);
          const impossible = (keys[i] === "fences" && vi === 0 && keys[j] === "gates" && vj !== "none");
          assert(ok || impossible, `pair ${keys[i]}=${vi} ${keys[j]}=${vj} missing`);
        }
      }
    }
  }
  assert(list.every((a) => a.fences > 0 || a.gates === "none"));
  assertEquals(pairwiseAxes().map(axesText), list.map(axesText), "same list every run");
});

Deno.test("axes: a core starts from its middle and grows inside out; the margin follows the fences", () => {
  const axes: Axes = { fences: 3, gates: "none", storeys: "tower", tunnel: "no", corners: "off", doors: "free", fenceCorners: false, houses: "one" };
  const { recipe, audit } = recipeFromAxes("t", "t", axes);
  assertEquals(recipe.start, "HouseH3In");
  assertEquals(recipe.phases.filter((p) => p.kind === "grow").map((p) => p.kind === "grow" && p.target).slice(0, 3), ["H3", "H2", "H"]);
  const close = recipe.phases.find((p) => p.kind === "close")!;
  assertEquals(close.kind === "close" && close.margin, 5);
  assertEquals(audit.required, ["H", "H2", "H3"]);
  const { config, report } = compileRecipe(recipe);
  assertEquals(config.startTileOptions.map((t) => t.name), ["HouseH3InStart"]);
  assert(!config.listFaceKey.some((t) => t.name === "HouseH3InStart"));
  assert(report.tiles.some((t) => t.name === "HouseH3InStart"), "the audit knows the start tile's sockets");
  assertEquals(config.retryUnresolved, 3);
});

Deno.test("catalogue: the file gives 12 game layouts with 4 looks each; bad entries are refused", () => {
  const cat: Catalogue = JSON.parse(Deno.readTextFileSync(new URL("../../../../../iso-config/generator-building-recipe/catalogue.json", import.meta.url)));
  const list = catalogueRecipes(cat);
  assertEquals(list.length, 12);
  assert(list.every((r) => r.recipe.game && r.entry.looks.length === 4));
  assertEquals(lookName("cottage", 2), "cottage_c");
  const bad = structuredClone(cat);
  (bad.layouts[0].axes as unknown as Record<string, unknown>).storeys = "castle";
  let error = "";
  try {
    catalogueRecipes(bad);
  } catch (e) {
    error = (e as Error).message;
  }
  assert(error.includes("storeys"), error);
});

Deno.test("generateWithRetries: no retry without retryUnresolved; never worse with it", () => {
  const { recipe } = recipeFromAxes("t", "t", { fences: 2, gates: "all", storeys: "core", tunnel: "dock", corners: "all", doors: "strict", fenceCorners: true, houses: "one" });
  const { config } = compileRecipe(recipe);
  const opts = { isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null };
  const plain = { ...withSteps(config, 80), retryUnresolved: 0 };
  for (let s = 1; s <= 6; s++) {
    const once = generateWithRetries(plain, opts, s * 101);
    assertEquals(once.seed, s * 101);
    const more = generateWithRetries({ ...plain, retryUnresolved: 3 }, opts, s * 101);
    assert(once.result.ok && more.result.ok);
    assert(more.result.totals.unresolved <= once.result.totals.unresolved);
  }
});

// ---- step 6: the 3D and the colours read the base type ----

Deno.test("3D: split labels keep their tile's shape (rules change no wall, door or corner)", () => {
  const cat: Catalogue = JSON.parse(Deno.readTextFileSync(new URL("../../../../../iso-config/generator-building-recipe/catalogue.json", import.meta.url)));
  for (const { recipe } of catalogueRecipes(cat)) {
    const strict = compileRecipe(recipe).config;
    const free = compileRecipe({ ...recipe, rules: [] }).config;
    const shapeOf = (c: BuildingConfig) => new Map(c.listFaceKey.map((t) => [t.name, tileShape(t.face, t.layer)]));
    const a = shapeOf(strict), b = shapeOf(free);
    for (const [name, shape] of a) assertEquals(shape, b.get(name), `${recipe.id} ${name}`);
  }
  assertEquals(sideKind("H_outD-dock"), "door");
  assertEquals(sideKind("F2_outD"), "door");
  assertEquals(sideKind("H_l-corner-innerCorner-door"), "along");
  assertEquals(sideKind("H_out"), "out");
  assertEquals(baseEdgeType("outD-dock"), "outD");
});

Deno.test("colours: a split type gets its base type's colour", () => {
  const { config } = compileRecipe(recipeFromAxes("t", "t", {
    fences: 1, gates: "all", storeys: "single", tunnel: "dock", corners: "outer", doors: "apart", fenceCorners: false, houses: "one",
  }).recipe);
  assertEquals(config.edgeColor["l-corner"], config.edgeColor["l"]);
  assertEquals(config.edgeColor["outD-dock"], config.edgeColor["outD"]);
  assertEquals(edgeColor(config, "H_r-corner"), config.edgeColor["r"]);
});

// ---- step 7: banana3 roles ----

Deno.test("banana3 roles: every key is an Asset Manager label, every recipe role has a row", async () => {
  const conf = new URL("../../../../../iso-config/", import.meta.url);
  const roles = JSON.parse(Deno.readTextFileSync(new URL("generator-building-recipe/banana3-roles.json", conf))).roles as Record<
    string,
    { keyR: number; styles: Record<string, Record<string, string[]>>; more?: { keyR: number; rows: string[] } }
  >;
  const { assetLabelsOf } = await import("../../../asset/assetLabel.ts");
  const labels = new Set<string>();
  for (const f of Deno.readDirSync(new URL("asset-manager/", conf))) {
    if (f.name.endsWith(".json")) for (const l of assetLabelsOf(JSON.parse(Deno.readTextFileSync(new URL(`asset-manager/${f.name}`, conf))))) labels.add(l);
  }
  for (const [role, r] of Object.entries(roles)) {
    assert([0, 1, 2, 3].includes(r.keyR), role);
    const keys = [...Object.values(r.styles).flatMap((s) => Object.values(s).flat()), ...(r.more?.rows ?? [])];
    assert(keys.length, `${role}: no row`);
    for (const k of keys) assert(labels.has(k), `${role}: ${k} is not an Asset Manager label`);
  }
  for (const need of ["house.wall", "house.corner", "house.door", "house.block", "roof.wall", "roof.innerCorner", "roof.corner", "fence.wall", "fence.corner", "fence.gate", "tunnel.path", "tunnel.corner", "tunnel.t", "tunnel.x", "tunnel.end"]) {
    assert(roles[need], `missing role ${need}`);
  }
});

Deno.test("mine: tiles sorted by face shape; recipe tiles get the same roles as hand-made ones", () => {
  const home = load("homestead_a");
  const mined = mineLooks([{ name: "homestead_a", config: home }]);
  assert(mined["house.wall"]?.some((l) => l.assets.some((a) => a.key.startsWith("Wall-A") && a.keyR === 1)));
  assert(mined["fence.corner"]?.length);
  const { config } = compileRecipe(recipeFromAxes("t", "t", { fences: 1, gates: "all", storeys: "single", tunnel: "dock", corners: "outer", doors: "apart", fenceCorners: false, houses: "one" }).recipe);
  const role = (name: string) => {
    const t = config.listFaceKey.find((x) => x.name === name)!;
    return roleOf(t.layer!, t.face);
  };
  assertEquals([role("HouseCorner"), role("HouseWallDoor"), role("HouseWallDock"), role("FenceGate"), role("TunnelT"), role("YardCornerInner")], [
    "house.corner", "house.door", "house.door", "fence.gate", "tunnel.t", "yard.innerCorner",
  ]);
});

// ---- step 8: themes ----

const conf8 = new URL("../../../../../iso-config/generator-building-recipe/", import.meta.url);
const ROLES: Roles = JSON.parse(Deno.readTextFileSync(new URL("banana3-roles.json", conf8))).roles;
const theme = (id: string): Theme => JSON.parse(Deno.readTextFileSync(new URL(`themes/${id}.json`, conf8)));

Deno.test("theme: walls stack one per storey, the roof on top, the door on the ground floor", () => {
  const { recipe } = recipeFromAxes("t", "t", { fences: 1, gates: "all", storeys: "tower", tunnel: "dock", corners: "outer", doors: "apart", fenceCorners: false, houses: "one" });
  const { config, report } = compileRecipe(recipe);
  const look = applyTheme(config, report, theme("tech"), ROLES, { id: "t_b", layoutName: "Test", description: "A test." });
  const tile = (name: string) => look.listFaceKey.find((t) => t.name === name)!;
  const hs = (name: string) => tile(name).variants[0].assets.map((a) => a.h ?? 0);
  assertEquals(hs("HouseWall"), [0, 1]); // 1 storey + roof
  assertEquals(hs("HouseH2Wall"), [0, 1, 2]);
  assertEquals(hs("HouseH3Corner"), [0, 1, 2, 3]);
  const dock = tile("HouseWallDock").variants[0].assets;
  assert(dock[0].key.startsWith("Walk-Door") && (dock[0].h ?? 0) === 0);
  assert(tile("HouseWall").variants[0].assets.at(-1)!.key.startsWith("Roof-C"));
  assertEquals(tile("HouseWall").pick, "building");
  assertEquals(tile("TunnelT").variants[0].assets[0].keyR, 1);
  assertEquals(look.startTileOptions[0].variants[0].assets.map((a) => a.h ?? 0), [2]); // block at the top storey, flat
  assertEquals(Object.keys(look.layerTint ?? {}).sort(), ["CL", "F", "H", "H2", "H3"]);
  assertEquals([look.id, look.name, look.description], ["t_b", "Tech Test", "A test. Look: tech."]);
  assert(config.listFaceKey.every((t) => t.variants.length === 0), "applyTheme leaves its input alone");
});

Deno.test("theme: every catalogue look draws its house walls and fences with known rows", () => {
  const cat: Catalogue = JSON.parse(Deno.readTextFileSync(new URL("catalogue.json", conf8)));
  for (const { recipe, entry } of catalogueRecipes(cat)) {
    const { config, report } = compileRecipe(recipe);
    entry.looks.forEach((id, i) => {
      const look = applyTheme(config, report, theme(id), ROLES, { id: lookName(entry.id, i), layoutName: entry.name });
      for (const t of look.listFaceKey.filter((t) => /^House.*(Wall|Corner)$/.test(t.name ?? "") || /^Fence\d*(Wall|Corner)$/.test(t.name ?? ""))) {
        assert(t.variants.length > 0 && t.variants.every((v) => v.assets.length > 0), `${look.id} ${t.name}: drawn`);
      }
      const keys = [...look.listFaceKey, ...look.startTileOptions].flatMap((t) => t.variants.flatMap((v) => v.assets.map((a) => a.key)));
      assert(!keys.some((k) => k.startsWith("Roof-Dome")), `${look.id}: Roof-Dome is never used`);
    });
  }
});
