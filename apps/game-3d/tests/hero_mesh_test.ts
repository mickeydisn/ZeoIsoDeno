/** The man made from the painted sheets: the written mesh holds together and stays light. */
import { assert, assertEquals } from "@std/assert";

const HERE = new URL("../../../iso-config/3d-people/heroes/", import.meta.url);

Deno.test("the heroic man: whole triangles, his height, light enough", async () => {
  const header = JSON.parse(await Deno.readTextFile(new URL("heroic.json", HERE)));
  const bin = (await Deno.readFile(new URL("heroic.bin", HERE))).buffer;
  const position = new Int16Array(bin, ...header.mesh.position as [number, number]);
  const index = new Uint16Array(bin, ...header.mesh.index as [number, number]);
  const points = position.length / 3;
  assertEquals(index.length, header.triangles * 3);
  assert(header.triangles >= 3000 && header.triangles <= 7000, `${header.triangles} triangles`);
  assert(index.every((i) => i < points));
  const heights = [...position].filter((_, i) => i % 3 === 1).map((v) => v / 8192);
  assert(Math.abs(Math.max(...heights) - 1.83) < 0.05 && Math.abs(Math.min(...heights)) < 0.02);
});
