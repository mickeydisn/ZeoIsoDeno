/** The far shape of a tree keeps the silhouette of the near one, for a fraction of its triangles. */
import { assert } from "@std/assert";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import { envGeometry } from "../../../libs/3d/voxelEnvThree.ts";
import { farLeaves, thinned } from "../../../libs/3d/look/farLeaves.ts";

const shapeOf = async (name: string) => {
  const text = await Deno.readTextFile(new URL(`../../../iso-config/asset-voxel-env/models/${name}.json`, import.meta.url));
  const near = envGeometry(generateModel(checkModel(JSON.parse(text)).conf, 3));
  near.computeBoundingBox();
  const far = farLeaves(near);
  far?.computeBoundingBox();
  return { near, far };
};

Deno.test("far leaves: the trees and bushes keep their width and height", async () => {
  for (const name of ["broadleaf", "blocks", "pine_round", "pine_tall", "feuillu_large", "bouleau"]) {
    const { near, far } = await shapeOf(name);
    assert(far, name);
    const a = near.boundingBox!, b = far.boundingBox!;
    for (const axis of ["x", "y", "z"] as const) {
      const size = a.max[axis] - a.min[axis];
      assert(Math.abs(b.max[axis] - a.max[axis]) < size * 0.3 + 0.08, `${name} ${axis} top ${a.max[axis]} ${b.max[axis]}`);
    }
    assert(far.getAttribute("position").count / 3 <= 90, name);
  }
});

Deno.test("far leaves: a spiky plant keeps its own triangles, fewer", async () => {
  const { near } = await shapeOf("fougere");
  const far = thinned(near, 24);
  assert(far.getAttribute("position").count / 3 <= 24);
});
