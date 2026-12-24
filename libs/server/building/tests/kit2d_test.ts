/** A 3D building kit made into a 2D kit, in a sandbox repository (never the real iso-config/). */
import { assert, assertEquals } from "@std/assert";
import type { ConfigChange } from "@iso-engine/config/types.ts";
import type { BuildingKit } from "@iso-engine/generator/building/assemble/types.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import { defaultKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { BUILDERS, CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigPipeline } from "../../config/pipeline.ts";
import { ConfigStore } from "../../config/store.ts";
import { syncKits2d } from "../kit2d.ts";

Deno.test("a 3D kit makes its 2D kit: sheet, asset labels, pieces; the sheet follows the 3D kit", async () => {
  const root = await Deno.makeTempDir({ prefix: "kit2d-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  const pipeline = new ConfigPipeline(store, BUILDERS, 20);
  const events: ConfigChange[] = [];
  store.bus.on({}, (c) => events.push(c));
  try {
    const kit = { ...defaultKit("fence"), colors: { red: { post: "#ff0000" } } };
    await store.write("asset-voxel-building-kit", "rails", kit);
    assertEquals(await syncKits2d(store, ["rails"]), ["3d-rails", "3d-rails-red"]);

    const flat = (await store.read<BuildingKit>("asset-building-kit", "3d-rails-red"))!.value;
    assertEquals([flat.role, flat.from], ["fence", { kit: "rails", colors: "red" }]);
    assert(flat.pieces.wall.variants.length === 3 && flat.pieces.corner, Object.keys(flat.pieces).join());

    pipeline.enqueue(["asset-voxel-building-kit/rails"], "test");
    await pipeline.idle();
    const rows = (await store.read<{ images: unknown[] }>("asset-manager", "3d-rails-red"))!.value.images.length;
    const png = await decodePng(await Deno.readFile(`${root}/img/asset-opti/voxel-kit/3d-rails-red.png`));
    assertEquals([png.width, png.height], [768, 224 * rows]);

    // Nothing changed: nothing drawn. The kit changes: its sheets follow.
    const drawn = () => events.filter((e) => e.kind === "build" && e.domain === "asset-voxel-building-kit").flatMap((e) => e.files ?? []);
    events.length = 0;
    pipeline.enqueue(["asset-voxel-building-kit/rails"], "test");
    await pipeline.idle();
    assertEquals(drawn(), []);
    const stored = (await store.read<Record<string, unknown>>("asset-voxel-building-kit", "rails"))!.value;
    await store.write("asset-voxel-building-kit", "rails", { ...stored, params: { kind: "mesh" } });
    pipeline.enqueue(["asset-voxel-building-kit/rails"], "test");
    await pipeline.idle();
    assertEquals(drawn(), ["img/asset-gen/voxel-kit/3d-rails.png", "img/asset-gen/voxel-kit/3d-rails-red.png"]);

    // A set of colours goes: its 2D kit goes. The 3D kit goes: they all go.
    const { colors: _, ...plain } = stored;
    await store.write("asset-voxel-building-kit", "rails", plain);
    assertEquals(await syncKits2d(store, ["rails"]), ["3d-rails"]);
    assertEquals(await store.read("asset-building-kit", "3d-rails-red"), null);
    await store.remove("asset-voxel-building-kit", "rails");
    assertEquals([await syncKits2d(store, ["rails"]), (await store.readAll("asset-building-kit")).entries.length], [[], 0]);
  } finally {
    pipeline.stop();
    store.close();
    await Deno.remove(root, { recursive: true });
  }
});
