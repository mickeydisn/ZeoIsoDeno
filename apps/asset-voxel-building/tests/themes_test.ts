/**
 * The themed looks of the recipe buildings (tools/themes.ts): valid kits and
 * looks, every tile drawn, the whole building grown in 3D (as game-world3d will),
 * and the colour schemes: another seed, other house colours.
 */
import { assert, assertEquals } from "@std/assert";
import { checkKit, checkLook, formatLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { buildingFaces, cellsFaces, layoutCells } from "@iso-engine/asset/voxelBuilding/building.ts";
import { generateLayout } from "@iso-engine/generator/building/generate/generator.ts";
import { planTiles, schemeColor, tileFaces } from "@iso-engine/asset/voxelBuilding/generate.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { catalogueLooks, themeKits, themeLook } from "../tools/themes.ts";

const ROOT = new URL("../../../", import.meta.url);
const readJson = async (rel: string) => JSON.parse(await Deno.readTextFile(new URL(rel, ROOT)));
const root = decodeURIComponent(ROOT.pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");

async function allKits(): Promise<Record<string, KitConf>> {
  const out: Record<string, KitConf> = {};
  for (const e of Deno.readDirSync(new URL("iso-config/asset-voxel-building/kits/", ROOT))) {
    if (e.name.endsWith(".json")) out[e.name.slice(0, -5)] = checkKit(await readJson(`iso-config/asset-voxel-building/kits/${e.name}`)).conf;
  }
  for (const [n, k] of Object.entries(themeKits())) {
    const { conf, problems } = checkKit(k);
    assertEquals(problems, [], `kit ${n}`);
    out[n] = conf;
  }
  return out;
}

async function envModels(): Promise<Record<string, ModelConf>> {
  const out: Record<string, ModelConf> = {};
  for (const e of Deno.readDirSync(new URL("iso-config/asset-voxel-env/models/", ROOT))) {
    if (e.name.endsWith(".json")) out[e.name.slice(0, -5)] = checkModel(await readJson(`iso-config/asset-voxel-env/models/${e.name}`)).conf;
  }
  return out;
}

Deno.test("themes: 30 looks, valid, every tile drawn, the building grown in 3D", async () => {
  const kits = await allKits(), models = await envModels();
  const looks = await catalogueLooks(root);
  assertEquals(looks.length, 30);
  for (const [name, theme, layout] of looks) {
    const b = await readJson(`iso-config/generator-building/${name}.json`) as BuildingConfig;
    const look = themeLook(name, b, theme, layout);
    const { conf, problems } = checkLook(look);
    assertEquals(problems, [], name);
    // The file format reads back the same.
    assertEquals(checkLook(JSON.parse(formatLook(conf))).conf, conf, `${name}: format round trip`);
    const plan = planTiles(conf, b, kits);
    assertEquals(plan.problems, [], name);
    // A wall or a fence on an outside side always draws (a yard may be empty, a fence's inner tile is).
    for (const p of plan.plans) {
      const outside = p.shape.sides.some((s) => s === "out" || s === "door");
      if (p.kit.archetype === "house" || (outside && p.kit.archetype !== "yard")) assert(tileFaces(conf, p, 0, models).length > 0, `${name}/${p.tile}: no face`);
    }
    const res = buildingFaces(conf, b, kits, { seed: 3, envModels: models });
    assert(res.ok, `${name}: ${!res.ok && res.error}`);
    if (res.ok) assert(res.faces.length > 100 && res.cells.length > 4, `${name}: ${res.faces.length} faces`);
  }
});

Deno.test("themes: a colour list gives each building its colours, one scheme for every role", async () => {
  const kits = await allKits();
  const b = await readJson("iso-config/generator-building/cottage_a.json") as BuildingConfig;
  const look = checkLook(themeLook("cottage_a", b, "timber", "Cottage")).conf;
  const colours = (scheme: number) => {
    const res = buildingFaces(look, b, kits, { seed: 1, scheme });
    assert(res.ok);
    return new Set(res.ok ? res.faces.map((f) => f.color.map((c) => c.toFixed(2)).join()) : []);
  };
  assert([...colours(0)].join("|") !== [...colours(1)].join("|"), "scheme 0 and 1 look the same");
  assertEquals([...colours(0)].join("|"), [...colours(3)].join("|"), "3 schemes: scheme 3 is scheme 0");
  assertEquals(schemeColor(["#000000", "#ffffff"], -1), "#ffffff");
  assertEquals(schemeColor("#123456", 5), "#123456");
});

Deno.test("look palette: checked and formatted", () => {
  const bad = checkLook({ version: 1, building: "x", layers: { H: { kit: "k", palette: { wall: "red", roof: [] } } } });
  assertEquals(bad.problems.length, 2);
  const ok = checkLook({ version: 1, building: "x", layers: { H: { kit: "k", palette: { wall: ["#AABBCC", "#000000"], roof: ["#111111"] } } } });
  assertEquals(ok.problems, []);
  assertEquals(ok.conf.layers.H.palette, { wall: ["#aabbcc", "#000000"], roof: "#111111" });
  assert(formatLook(ok.conf).includes(`"palette": { "roof": "#111111", "wall": ["#aabbcc", "#000000"] }`));
});

Deno.test("cellsFaces of a grown layout = buildingFaces (what game-world3d draws)", async () => {
  const kits = await allKits();
  const b = await readJson("iso-config/generator-building/keep_b.json") as BuildingConfig;
  const look = checkLook(themeLook("keep_b", b, "tech", "Keep")).conf;
  const whole = buildingFaces(look, b, kits, { seed: 4 });
  const grown = generateLayout(b, { seed: 4, isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null });
  assert(whole.ok && grown.ok);
  if (whole.ok && grown.ok) assertEquals(cellsFaces(look, b, kits, layoutCells(grown), { seed: 4 }).faces, whole.faces);
});
