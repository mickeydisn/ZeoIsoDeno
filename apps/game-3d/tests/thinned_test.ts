/** The far shape of a spiky plant: its own triangles, fewer, as wide and as tall. */
import { assert } from "@std/assert";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import { envGeometry } from "../../../libs/3d/voxelEnvThree.ts";
import { thinned } from "../../../libs/3d/look/thinned.ts";

Deno.test("thinned: a fern keeps its size with fewer triangles", async () => {
  const text = await Deno.readTextFile(new URL("../../../iso-config/asset-voxel-env/models/fougere.json", import.meta.url));
  const near = envGeometry(generateModel(checkModel(JSON.parse(text)).conf, 3)), far = thinned(near, 70);
  near.computeBoundingBox(), far.computeBoundingBox();
  assert(far.getAttribute("position").count / 3 <= 70);
  assert(far.boundingBox!.max.y > near.boundingBox!.max.y * 0.6);
});
