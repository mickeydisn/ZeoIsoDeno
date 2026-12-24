/** The server's readers of map configs and voxel folders. Reads only (and a temporary folder). */
import { assert, assertEquals } from "@std/assert";
import { readMapConfigs } from "../map/mapConfigs.ts";
import { readFolder } from "../voxel/voxelFiles.ts";

Deno.test("map: every map config folder is read, default first", async () => {
  const maps = await readMapConfigs();
  assertEquals(Object.keys(maps)[0], "default");
  assert(Object.keys(maps.default).length > 0);
});

Deno.test("voxel: readFolder gives the JSON files by name, and nothing for a missing folder", async () => {
  const dir = await Deno.makeTempDir();
  try {
    await Deno.writeTextFile(`${dir}/tree.json`, "{}");
    await Deno.writeTextFile(`${dir}/notes.txt`, "x");
    assertEquals(await readFolder(dir), { tree: "{}" });
    assertEquals(await readFolder(`${dir}/none`), {});
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});
