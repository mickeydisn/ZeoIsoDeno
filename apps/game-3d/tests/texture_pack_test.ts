/** Every pattern a building uses has its picture in the texture pack (null in the settings: the drawn pattern is kept on purpose). */
import { assertEquals } from "@std/assert";
import { MATERIALS } from "@iso-engine/generator/voxelBuilding/materials.ts";
import { placeableFaces, PLACEABLES } from "../../../iso-game/3d/placeable.ts";
import { GROUND_LAYERS } from "../../../iso-game/3d/groundPack.ts";

/** Drawn by the shader alone: glass and lights, flames, leaves, and faces with no material. */
const DRAWN = new Set(["none", "glass", "shopglass", "lit", "fire", "leaf"]);

Deno.test("texture pack: every pattern used by a building has a layer", async () => {
  const conf = JSON.parse(await Deno.readTextFile(new URL("../tools/texture-pack.json", import.meta.url)));
  const layers = new Set(conf.grids.flat()), used = new Set<string>();
  for (const p of PLACEABLES) for (const f of placeableFaces(p.id, { x: 0, y: 0, r: 0, seed: 1, fill: 100 })) used.add(f.material ?? "none");
  assertEquals([...used].filter((m) => !DRAWN.has(m) && conf.kinds[m] !== null && !layers.has(conf.kinds[m])), []);
  for (const m of Object.keys(conf.kinds)) assertEquals((MATERIALS as readonly string[]).includes(m), true, m);
});

Deno.test("texture pack: the ground and the paths have their layers", async () => {
  const conf = JSON.parse(await Deno.readTextFile(new URL("../tools/texture-pack.json", import.meta.url)));
  const layers = new Set(conf.grids.flat());
  assertEquals(GROUND_LAYERS.filter((id) => !layers.has(id)), []);
});
