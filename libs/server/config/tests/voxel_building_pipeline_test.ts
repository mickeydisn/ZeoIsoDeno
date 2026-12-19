/** The Voxel Building in the config pipeline, in a sandbox repository (never the real iso-config/). */
import { assert, assertEquals } from "@std/assert";
import type { ConfigChange } from "@iso-engine/config/types.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import { defaultKit, defaultLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { assetConfigFor, composerConfigFor } from "@iso-engine/asset/voxelBuilding/exports.ts";
import { lookSheetRows } from "@iso-engine/asset/voxelBuilding/sheet.ts";
import type { LookConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { CONFIG_HANDLERS } from "../domains.ts";
import { ConfigPipeline } from "../pipeline.ts";
import { ConfigStore } from "../store.ts";

const SHED = JSON.parse(await Deno.readTextFile(new URL("../../../../iso-config/generator-building/shed_a.json", import.meta.url))) as BuildingConfig;
const look: LookConf = { ...defaultLook("shed_a"), layers: { H: { kit: "house", storeys: "auto" }, F: { kit: "fence" } } };

async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "voxel-building-pipeline-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  const kits = { house: defaultKit("house"), fence: defaultKit("fence") };
  await store.write("generator-building", "shed_a", SHED);
  await store.write("asset-voxel-kit", "house", kits.house);
  await store.write("asset-voxel-kit", "fence", kits.fence);
  await store.write("asset-voxel-kit", "unused", defaultKit("yard"));
  await store.write("asset-voxel-building", "shed_a", look);
  const rows = lookSheetRows("shed_a", look, SHED, kits).rows;
  await store.write("asset-composer", "voxel-building", composerConfigFor({ shed_a: rows }));
  await store.write("asset-manager", "vb_shed_a", assetConfigFor("shed_a", rows));
  const pipeline = new ConfigPipeline(store, undefined, 20);
  const events: ConfigChange[] = [];
  store.bus.on({}, (c) => events.push(c));
  return {
    root, store, pipeline, events, rows,
    [Symbol.asyncDispose]: async () => {
      pipeline.stop();
      store.close();
      await Deno.remove(root, { recursive: true });
    },
  };
}

const pngBuilds = (events: ConfigChange[]) =>
  events.filter((e) => e.kind === "build" && e.files?.length).map((e) => `${e.domain}/${e.name} ${e.files!.join(",")}`);

Deno.test("voxel building pipeline: a look renders its sheet, the composer exports it; kit and building changes render it again", async () => {
  await using t = await sandbox();
  const g = await t.pipeline.currentGraph();
  assertEquals(g.upstream("asset-voxel-building/shed_a"), ["asset-voxel-kit/fence", "asset-voxel-kit/house", "generator-building/shed_a"]);
  assert(!g.downstream("asset-voxel-kit/unused").includes("asset-voxel-building/shed_a"));

  t.pipeline.enqueue(["asset-voxel-building/shed_a"], "test");
  await t.pipeline.idle();
  assertEquals(pngBuilds(t.events), [
    "asset-voxel-building/shed_a img/asset-gen/voxel-building/vb_shed_a.png",
    "asset-composer/voxel-building img/asset-opti/voxel-building/vb_shed_a.png",
  ]);
  const png = await decodePng(await Deno.readFile(`${t.root}/img/asset-gen/voxel-building/vb_shed_a.png`));
  assertEquals([png.width, png.height], [768, 224 * t.rows.length]);

  // A kit changes: the look is rendered again.
  t.events.length = 0;
  await t.store.write("asset-voxel-kit", "fence", { ...defaultKit("fence"), params: { kind: "mesh" } });
  t.pipeline.enqueue(["asset-voxel-kit/fence"], "test");
  await t.pipeline.idle();
  assert(pngBuilds(t.events).some((x) => x.startsWith("asset-voxel-building/shed_a")), pngBuilds(t.events).join(" | "));

  // Nothing changed: nothing rendered.
  t.events.length = 0;
  t.pipeline.enqueue(["asset-voxel-kit/fence"], "test");
  await t.pipeline.idle();
  assertEquals(pngBuilds(t.events), []);

  // The 2D building changes (a tile's edge): the look reads it, so it is rendered again.
  t.events.length = 0;
  const changed = structuredClone(SHED);
  const wall = changed.listFaceKey.find((d) => d.name === "HouseWallDoor")!;
  wall.face = ["H_eq", "H_l", "H_out", "H_r"];
  await t.store.write("generator-building", "shed_a", changed);
  t.pipeline.enqueue(["generator-building/shed_a"], "test");
  await t.pipeline.idle();
  assert(pngBuilds(t.events).some((x) => x.startsWith("asset-voxel-building/shed_a")), pngBuilds(t.events).join(" | "));
});
