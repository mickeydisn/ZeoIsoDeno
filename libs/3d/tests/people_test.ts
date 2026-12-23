/** The files of the people: licence, budget, every piece at three details and every clip whole. */
import { assert, assertEquals } from "@std/assert";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";
import type { PeopleFile } from "../character/people/format.ts";

const DIR = new URL(`../../../${PEOPLE_DIR}/`, import.meta.url);
const file: PeopleFile = JSON.parse(await Deno.readTextFile(new URL("people.json", DIR)));
const size = (await Deno.stat(new URL("people.bin", DIR))).size;

Deno.test("the licence of the packs is beside them and everything fits in 6 MB", async () => {
  assert((await Deno.readTextFile(new URL("LICENSE.txt", DIR))).includes("CC0"));
  let total = 0;
  for await (const e of Deno.readDir(DIR)) total += (await Deno.stat(new URL(e.name, DIR))).size;
  assert(total < 6 * 1024 * 1024, `${total} bytes`);
});

Deno.test("each piece has three details, lighter and lighter, inside the file", () => {
  for (const sex of Object.values(file.sexes)) {
    for (const [name, mesh] of Object.entries(sex.meshes)) {
      const [close, near, far] = mesh.lods.map((l) => l.triangles);
      assert(close >= near && near >= far && far > 0, `${name}: ${close} ${near} ${far}`);
      for (const l of mesh.lods) assert(l.index[0] + l.index[1] * 2 <= size, name);
    }
  }
});

Deno.test("the clips of the game move every joint of the skeleton", () => {
  for (const sex of Object.values(file.sexes)) {
    assert(sex.meshes.head && sex.meshes.dress && sex.meshes.hood);
    for (const name of ["idle", "walk", "run", "sit", "hammer", "pickup", "jump"]) {
      assertEquals(sex.clips[name]?.tracks.length, file.joints.length, name);
    }
  }
});
