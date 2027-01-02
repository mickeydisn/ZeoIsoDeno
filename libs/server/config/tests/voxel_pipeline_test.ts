/** The Voxel Environment in the config pipeline, in a sandbox repository (never the real iso-config/). */
import { assert, assertEquals } from "@std/assert";
import type { ConfigChange } from "@iso-engine/config/types.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import { assetConfigFor, composerConfigFor } from "@iso-engine/asset/voxelEnv/exports.ts";
import type { SheetConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { BUILDERS, CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigPipeline } from "../pipeline.ts";
import { ConfigStore } from "../store.ts";

const model = (h: number, color: string) => ({
  version: 1, archetype: "block", style: "lowpoly", description: "", palette: { block: color }, params: { size: { h } },
});
const sheetA: SheetConf = { version: 1, out: "voxel-env/VoxA.png", rows: [{ label: "vox_a", model: "ma", seed: 1 }] };
const sheetB: SheetConf = { version: 1, out: "voxel-env/VoxB.png", rows: [{ label: "vox_b", model: "mb", seed: 1 }, { label: "vox_b2", model: "mb", seed: 2 }] };

async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "voxel-pipeline-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  await store.write("asset-voxel-model", "ma", model(1, "#ff0000"));
  await store.write("asset-voxel-model", "mb", model(0.5, "#00ff00"));
  await store.write("asset-voxel-env", "VoxA", sheetA);
  await store.write("asset-voxel-env", "VoxB", sheetB);
  await store.write("asset-composer", "voxel-env", composerConfigFor([sheetA, sheetB]));
  await store.write("asset-manager", "VoxA", assetConfigFor(sheetA));
  await store.write("asset-manager", "VoxB", assetConfigFor(sheetB));
  const pipeline = new ConfigPipeline(store, BUILDERS, 20);
  const events: ConfigChange[] = [];
  store.bus.on({}, (c) => events.push(c));
  return {
    root, store, pipeline, events,
    [Symbol.asyncDispose]: async () => {
      pipeline.stop();
      store.close();
      await Deno.remove(root, { recursive: true });
    },
  };
}

const builds = (events: ConfigChange[]) =>
  events.filter((e) => e.kind === "build").map((e) => `${e.domain}/${e.name}${e.files?.length ? ` ${e.files.join(",")}` : ""}`);

Deno.test("voxel pipeline: a sheet reads its models; a model change renders only its sheets, then the composer export", async () => {
  await using t = await sandbox();
  const g = await t.pipeline.currentGraph();
  assertEquals(g.downstream("asset-voxel-model/ma"), ["asset-voxel-env/VoxA", "asset-composer/voxel-env", "asset-manager/VoxA", "asset-manager/VoxB"]);

  // First run: both sheets rendered, the two groups exported, both assets checked.
  t.pipeline.enqueue(["asset-voxel-env/VoxA", "asset-voxel-env/VoxB"], "test");
  await t.pipeline.idle();
  assertEquals(builds(t.events), [
    "asset-voxel-env/VoxA img/asset-gen/voxel-env/VoxA.png",
    "asset-voxel-env/VoxB img/asset-gen/voxel-env/VoxB.png",
    "asset-composer/voxel-env img/asset-opti/voxel-env/VoxA.png,img/asset-opti/voxel-env/VoxB.png",
    "asset-manager/VoxA",
    "asset-manager/VoxB",
  ]);
  const b = await decodePng(await Deno.readFile(`${t.root}/img/asset-opti/voxel-env/VoxB.png`));
  assertEquals([b.width, b.height], [768, 448]);

  // Model ma changes: only VoxA is rendered again and exported again.
  t.events.length = 0;
  await t.store.write("asset-voxel-model", "ma", model(0.7, "#0000ff"));
  t.pipeline.enqueue(["asset-voxel-model/ma"], "test");
  await t.pipeline.idle();
  const after = builds(t.events);
  assertEquals(after.slice(0, 2), [
    "asset-voxel-env/VoxA img/asset-gen/voxel-env/VoxA.png",
    "asset-composer/voxel-env img/asset-opti/voxel-env/VoxA.png",
  ]);
  assert(!after.some((x) => x.includes("VoxB.png")), after.join(" | "));

  // The same model again: nothing to render.
  t.events.length = 0;
  t.pipeline.enqueue(["asset-voxel-model/ma"], "test");
  await t.pipeline.idle();
  assertEquals(builds(t.events).filter((x) => x.includes(".png")), []);
});
