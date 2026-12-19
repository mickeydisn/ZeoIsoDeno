/**
 * Recipe compiler, step 1 (no rules): a recipe with today's modules must give the same
 * relation as the hand-made configs: same faces (up to rotation), same links.
 *
 *   deno test --allow-read libs/engine/generator/building/tests/recipe_compile_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { compileRecipe } from "../recipe/compile.ts";
import { checkGraph } from "../config/graphCheck.ts";
import type { BuildingConfig, Face } from "../types.ts";
import type { Recipe } from "../recipe/types.ts";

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
