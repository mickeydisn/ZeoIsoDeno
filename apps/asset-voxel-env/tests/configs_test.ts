/** The real iso-config/asset-voxel-env files: valid, in their stable format, and complete. */
import { ConfHistory } from "../web/undo.ts";
import type { ModelEntry, SheetEntry } from "../web/types.ts";
import { assert, assertEquals } from "@std/assert";
import { checkModel, checkSheet, formatModel, formatSheet } from "../../../libs/engine/asset/voxelEnv/conf.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = async (rel: string) => await Deno.readTextFile(new URL(rel, ROOT));

async function jsonFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for await (const e of Deno.readDir(new URL(dir, ROOT))) if (e.name.endsWith(".json")) out.push(e.name);
  return out.sort();
}

Deno.test("voxel env configs: every model and sheet is valid and already formatted", async () => {
  const models = new Set<string>();
  for (const f of await jsonFiles("iso-config/asset-voxel-env/models/")) {
    const text = await read(`iso-config/asset-voxel-env/models/${f}`);
    const { conf, problems } = checkModel(JSON.parse(text));
    assertEquals(problems, [], f);
    assertEquals(formatModel(conf), text, `${f} is not in the stable format (agent-tools/pictures/voxel-env/format.ts)`);
    models.add(f.slice(0, -5));
  }
  for (const f of await jsonFiles("iso-config/asset-voxel-env/sheets/")) {
    const text = await read(`iso-config/asset-voxel-env/sheets/${f}`);
    const { conf, problems } = checkSheet(JSON.parse(text));
    assertEquals(problems, [], f);
    assertEquals(formatSheet(conf), text, f);
    for (const r of conf.rows) assert(models.has(r.model), `${f}: ${r.label} uses missing model ${r.model}`);
  }
});

for (const [sheetName, group] of [["VoxTree", "NatureTree"], ["VoxRock", "NatureRock"], ["VoxFlower", "NatureFlower"]]) {
  Deno.test(`voxel env configs: ${sheetName} has a vox_ row for every ${group} asset of the default-max map`, async () => {
    const items = await read("iso-config/generator-map/default-max/items.json");
    // The labels the map uses, without the vox_ prefix (default-max is switched to them, step 7).
    const used = new Set([...items.matchAll(/"key":\s*"([A-Za-z0-9_]+)_(?:NE|NW|SW|SE)(?:#[^"]*)?"/g)].map((m) => m[1].replace(/^vox_/, "")));
    const labels = JSON.parse(await read(`iso-config/asset-manager/${group}.json`)).images.map((i: { label: string }) => i.label);
    const wanted = labels.filter((l: string) => used.has(l)).map((l: string) => `vox_${l}`).sort();
    const sheet = checkSheet(JSON.parse(await read(`iso-config/asset-voxel-env/sheets/${sheetName}.json`))).conf;
    // Rows the map no longer uses may stay (other maps, later use): only a missing one is a problem.
    const rows = new Set(sheet.rows.map((r) => r.label));
    assertEquals(wanted.filter((l: string) => !rows.has(l)), [], "labels of the map without a row");
  });
}

Deno.test("voxel env configs: the composer and Asset Manager configs follow the sheets (else run agent-tools/pictures/voxel-env/exports.ts)", async () => {
  const { assetConfigFor, composerConfigFor, sheetGroup } = await import("../../../libs/engine/asset/voxelEnv/exports.ts");
  const sheets = [];
  for (const f of await jsonFiles("iso-config/asset-voxel-env/sheets/")) {
    sheets.push(checkSheet(JSON.parse(await read(`iso-config/asset-voxel-env/sheets/${f}`))).conf);
  }
  const composer = JSON.parse(await read("iso-config/asset-composer/voxel-env.json"));
  const want = composerConfigFor(sheets);
  assertEquals([composer.input_path, composer.output_path, composer.sheets, composer.groups], [want.input_path, want.output_path, want.sheets, want.groups]);
  for (const s of sheets) {
    const asset = JSON.parse(await read(`iso-config/asset-manager/${sheetGroup(s)}.json`));
    assertEquals(asset, { ...assetConfigFor(s) });
  }
});

Deno.test("voxel env configs: every item key of default-max finds its asset; default keeps the old ones", async () => {
  const labels = new Set<string>();
  for (const f of await jsonFiles("iso-config/asset-manager/")) {
    for (const im of JSON.parse(await read(`iso-config/asset-manager/${f}`)).images ?? []) labels.add(im.label);
  }
  // A sheet switched off is known, just not drawn.
  for (const f of await jsonFiles("iso-config/asset-voxel-env/sheets/")) {
    for (const r of checkSheet(JSON.parse(await read(`iso-config/asset-voxel-env/sheets/${f}`))).conf.rows) if (r.off) labels.add(r.label);
  }
  const keys = (map: string) => read(`iso-config/generator-map/${map}/items.json`)
    .then((t) => (JSON.parse(t).items as { key: string }[]).map((i) => /^(.*?)(_NE|_SE|_SW|_NW)?(#.*)?$/.exec(i.key)![1]));
  const max = await keys("default-max");
  assertEquals(max.filter((l) => !labels.has(l)), []);
  assert(max.every((l) => l.startsWith("vox_") || !labels.has(`vox_${l}`)), "default-max: a key still on an old asset that has a vox_ version");
  assert(!(await keys("default")).some((l) => l.startsWith("vox_")), "the default map must keep the old assets");
});

Deno.test("undo: models and sheets go back together, a new file starts again", () => {
  const entry = <T>(conf: T) => ({ saved: "", conf, problems: [] });
  const models = new Map([["m", entry({ seed: 1 })]]) as unknown as Map<string, ModelEntry>;
  const sheets = new Map() as Map<string, SheetEntry>, history = new ConfHistory();
  history.track(models, sheets);
  const before = models.get("m")!.conf;
  models.get("m")!.conf = { ...before, params: { a: 1 } };
  history.track(models, sheets);
  assertEquals(history.step(models, sheets, "undo"), true);
  assertEquals(models.get("m")!.conf, before);
  models.set("n", models.get("m")!);
  history.track(models, sheets);
  assertEquals([history.canUndo, history.canRedo], [false, false]);
});
