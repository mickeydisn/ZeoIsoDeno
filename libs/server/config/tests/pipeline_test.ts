import { assert, assertEquals } from "@std/assert";
import type { ConfigChange } from "@iso-engine/config/types.ts";
import { configGraph } from "@iso-engine/registry/configGraph.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { emptySheetMods } from "@iso-engine/asset/sheet/model.ts";
import { BUILDERS, CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigPipeline } from "../pipeline.ts";
import { ConfigStore } from "../store.ts";

/** A 768x224 sheet (one row of 4 cells), each cell a filled square of `rgb`. */
function sheet(rgb: [number, number, number]): Raster {
  const r = new Raster(768, 224);
  for (let c = 0; c < 4; c++) {
    for (let y = 80; y < 200; y++) {
      for (let x = c * 192 + 50; x < c * 192 + 140; x++) {
        r.data.set([...rgb, 255], (y * 768 + x) * 4);
      }
    }
  }
  return r;
}

const asset = {
  version: 1,
  group: "Thing",
  mgroup: "Test",
  src: "t/Thing.png",
  imgType: "default",
  images: [{ label: "thing", row: 0 }],
};
const composer = {
  version: 2,
  folder: "img",
  input_path: "asset-gen/t",
  output_path: "asset-opti/t",
  sheets: {
    "s.png": { scale: 1, offset_x: 0, offset_y: 0, layout: "default" },
  },
  groups: [{ name: "_NOT_USED_", rows: [] }, {
    name: "Thing",
    rows: [{ file: "s.png", index: 0, cells: [] }],
  }],
};
const graph = {
  version: 1, name: "g", description: "", layerColor: {}, edgeColor: {}, edgeFactor: {}, phases: [], faceLinks: [], startTileOptions: [],
  listFaceKey: [{ name: "a", layer: "H", face: ["H_eq", "H_eq", "H_eq", "H_eq"], weight: 1, allowMove: true, isFrise: true, functions: [] }],
};
const kit = { version: 1, role: "house", description: "", pieces: { inside: { variants: [{ weight: 1, assets: [{ key: "thing", keyR: 0 }] }] } } };
const building = { version: 1, name: "b", description: "", graph: "g", growth: { phases: [] }, layers: { H: { kit: "k" } } };

/** A sandbox repository: a sheet, a composer config exporting it, an asset config of the export, a building using the asset. */
async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "config-pipeline-" });
  await Deno.mkdir(`${root}/img/asset-gen/t`, { recursive: true });
  await Deno.writeFile(
    `${root}/img/asset-gen/t/s.png`,
    await encodePng(sheet([200, 40, 40])),
  );
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  const mods = emptySheetMods();
  mods.sheet.hue = 90;
  await store.write("asset-sheet-editor", "t", {
    version: 1,
    dir: "t",
    sheets: { "s.png": mods },
  });
  await store.write("asset-composer", "t", composer);
  await store.write("asset-manager", "Thing", asset);
  await store.write("generator-building-graph", "g", graph);
  await store.write("asset-building-kit", "k", kit);
  await store.write("building-config", "b", building);
  const pipeline = new ConfigPipeline(store, BUILDERS, 20);
  const events: ConfigChange[] = [];
  store.bus.on({}, (c) => events.push(c));
  return {
    root,
    store,
    pipeline,
    events,
    pixel: async (rel: string, x: number, y: number) => {
      const img = await decodePng(await Deno.readFile(`${root}/${rel}`));
      return Array.from(
        img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4),
      );
    },
    [Symbol.asyncDispose]: async () => {
      await pipeline.idle(); // a run still going would write in the folder being removed
      pipeline.stop();
      store.close();
      for (let i = 0;; i++) { // Windows gives a folder back a little after its watcher closes
        try {
          return await Deno.remove(root, { recursive: true });
        } catch (e) {
          if (i === 20) throw e;
          await new Promise((r) => setTimeout(r, 100));
        }
      }
    },
  };
}

const FIXED = "img/asset-gen/t/s_fixed.png",
  EXPORT = "img/asset-opti/t/Thing.png";
const summary = (events: ConfigChange[]) =>
  events.filter((e) => e.kind === "build" || e.kind === "impact").map((e) =>
    `${e.kind} ${e.domain}/${e.name}${
      e.files?.length ? ` ${e.files.join(",")}` : ""
    }`
  );

/** Waits until the pipeline has nothing left to do and says nothing more (a fixed wait is too short on a busy computer). */
async function quiet(t: { pipeline: { idle(): Promise<void> }; events: unknown[] }): Promise<void> {
  const end = Date.now() + 60_000; // a pipeline that never rests fails here with its last events, it does not hang the suite
  for (let still = 0, seen = -1; still < 3;) {
    assert(Date.now() < end, `the pipeline never rests: ${JSON.stringify(t.events.slice(-4))}`);
    await new Promise((r) => setTimeout(r, 60));
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([t.pipeline.idle(), new Promise((r) => timer = setTimeout(r, 60_000))]);
    clearTimeout(timer);
    still = t.events.length === seen ? still + 1 : 0;
    seen = t.events.length;
  }
}

Deno.test("relations: sheet -> composer -> asset -> building", async () => {
  await using t = await sandbox();
  const g = await t.pipeline.currentGraph();
  assertEquals(g.downstream("asset-sheet-editor/t"), [
    "asset-composer/t",
    "asset-manager/Thing",
    "asset-building-kit/k",
    "building-config/b",
    "generator-city/default",
  ]);
  assertEquals(configGraph([]).toJSON(), { nodes: [], edges: [] });
});

Deno.test("pipeline: a sheet change renders its _fixed, exports the composer group, checks the asset, checks the building", async () => {
  await using t = await sandbox();
  await t.store.watch(20);
  t.pipeline.start();
  await quiet(t);
  assertEquals(summary(t.events), [
    `build asset-sheet-editor/t ${FIXED}`,
    `build asset-composer/t ${EXPORT}`,
    "build asset-manager/Thing",
    "build asset-building-kit/k",
    "build building-config/b",
    "impact generator-city/default",
  ]);
  const first = await t.pixel(EXPORT, 100, 150);
  assertEquals(first[3], 255);
  assert(first[1] > first[0], `hue 90 turns red to green-ish: ${first}`);

  // The sheet's colour changes: everything downstream follows, in order.
  t.events.length = 0;
  const mods = emptySheetMods();
  mods.sheet.hue = -120;
  await t.store.write("asset-sheet-editor", "t", {
    version: 1,
    dir: "t",
    sheets: { "s.png": mods },
  });
  await quiet(t);
  assertEquals(summary(t.events), [
    `build asset-sheet-editor/t ${FIXED}`,
    `build asset-composer/t ${EXPORT}`,
    "build asset-manager/Thing",
    "build asset-building-kit/k",
    "build building-config/b",
    "impact generator-city/default",
  ]);
  const second = await t.pixel(EXPORT, 100, 150);
  assert(second[2] > second[1], `hue -120 turns red to blue-ish: ${second}`);

  // A view-only composer change: nothing to render, nothing downstream.
  t.events.length = 0;
  await t.store.write("asset-composer", "t", {
    ...composer,
    active_group: "Thing",
  });
  await quiet(t);
  assertEquals(summary(t.events), []);

  // A new source image (an export of the Animation Variants, a paint program): seen on disk, same chain.
  t.events.length = 0;
  await Deno.writeFile(
    `${t.root}/img/asset-gen/t/s.png`,
    await encodePng(sheet([40, 200, 40])),
  );
  for (let i = 0; i < 100 && !summary(t.events).length; i++) {
    await new Promise((r) => setTimeout(r, 30));
  }
  await quiet(t);
  assertEquals(summary(t.events).slice(0, 2), [
    `build asset-sheet-editor/t ${FIXED}`,
    `build asset-composer/t ${EXPORT}`,
  ]);
  const report = t.pipeline.history[0];
  assert(report.cause.startsWith("image img/asset-gen/t/s.png"), report.cause);
});

Deno.test("pipeline: the asset check reports rows beyond the sheet", async () => {
  await using t = await sandbox();
  t.pipeline.start();
  await quiet(t);
  t.events.length = 0;
  await t.store.write("asset-manager", "Thing", {
    ...asset,
    images: [...asset.images, { label: "ghost", row: 3 }],
  });
  t.pipeline.enqueue(["asset-manager/Thing"], "test");
  await quiet(t);
  const check = t.events.find((e) => e.kind === "build" && e.name === "Thing");
  assertEquals(check?.issues, ["ghost: row 3 is beyond t/Thing.png (1 rows)"]);
});

Deno.test("pipeline: force renders every output again; a lone _fixed is copied back as the source", async () => {
  await using t = await sandbox();
  t.pipeline.start();
  await quiet(t);

  // Up to date: a plain run writes nothing, a forced one writes the _fixed again.
  t.events.length = 0;
  t.pipeline.enqueue(["asset-sheet-editor/t"], "test");
  await quiet(t);
  assertEquals(summary(t.events), []);
  t.pipeline.enqueue(["asset-sheet-editor/t"], "test", true);
  await quiet(t);
  assertEquals(summary(t.events).slice(0, 1), [
    `build asset-sheet-editor/t ${FIXED}`,
  ]);

  // The source is gone, its _fixed is all that is left: it becomes the source again.
  await Deno.remove(`${t.root}/img/asset-gen/t/s.png`);
  t.events.length = 0;
  t.pipeline.enqueue(["asset-sheet-editor/t"], "test");
  await quiet(t);
  const source = await decodePng(
    await Deno.readFile(`${t.root}/img/asset-gen/t/s.png`),
  );
  assertEquals([source.width, source.height], [768, 224]);
  assert(
    summary(t.events)[0].includes("img/asset-gen/t/s.png"),
    summary(t.events).join(" | "),
  );
});

Deno.test("pipeline: a label renamed in the Asset Manager gives its buildings an issue, and back", async () => {
  await using t = await sandbox();
  t.pipeline.start();
  await quiet(t);
  const issuesOf = () => t.events.filter((e) => e.kind === "build" && e.domain === "asset-building-kit").at(-1)?.issues;

  t.events.length = 0;
  await t.store.write("asset-manager", "Thing", { ...asset, images: [{ label: "thing2", row: 0 }] });
  await quiet(t);
  assertEquals(issuesOf(), ['inside / variant 1: unknown asset "thing"']);

  t.events.length = 0;
  await t.store.write("asset-manager", "Thing", asset);
  await quiet(t);
  assertEquals(issuesOf(), []);
});

Deno.test("routes: /api/config/usage", async () => {
  const { Application } = await import("https://deno.land/x/oak/mod.ts");
  const { configRoutes } = await import("../routes.ts");
  const { DOMAIN_ROUTES } = await import("../../registry.ts");
  await using t = await sandbox();
  const app = new Application();
  app.use(configRoutes(t.store, t.pipeline, undefined, DOMAIN_ROUTES).routes());
  const get = async (path: string) => {
    const res = await app.handle(new Request(`http://x${path}`));
    return { status: res!.status, body: await res!.json() };
  };
  await quiet(t);
  const use = { label: "thing", domain: "asset-building-kit", name: "k", part: "inside", variant: 0, index: 0 };
  assertEquals((await get("/api/config/usage")).body, { labels: { thing: [use] } });
  assertEquals((await get("/api/config/usage/asset-manager/Thing")).body, { name: "Thing", labels: { thing: [use] } });
  assertEquals((await get("/api/config/usage/asset-manager/Nope")).status, 404);
});

Deno.test("pipeline: a wake-up with nothing left to do does not leave it busy for ever", async () => {
  const store = new ConfigStore(await Deno.makeTempDir({ prefix: "config-pipeline-" }), CONFIG_HANDLERS);
  const pipeline = new ConfigPipeline(store, BUILDERS, 20);
  // The timer of a change that the run before already took.
  await pipeline["drain"]();
  assertEquals(pipeline["running"], null);
  await Deno.remove(store.root, { recursive: true });
});
