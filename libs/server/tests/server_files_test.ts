/** The server's readers of worlds, map configs and voxel folders. Reads only (and a temporary folder). */
import { assert, assertEquals } from "@std/assert";
import { readMapConfigs } from "../map/mapConfigs.ts";
import { readFolder } from "../voxel/voxelFiles.ts";
import { readWorld, worldNames } from "../world/worldFiles.ts";

Deno.test("map: every map config folder is read, default first", async () => {
  const maps = await readMapConfigs();
  assertEquals(Object.keys(maps)[0], "default");
  assert(Object.keys(maps.default).length > 0);
});

Deno.test("world: a name that does not exist or leaves the folder gives no world", async () => {
  assertEquals(await readWorld("no-such-world-here"), null);
  assertEquals(await readWorld("../../deno"), null);
  const names = await worldNames();
  assert(names.every((n) => !n.includes("/")), names.join());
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
