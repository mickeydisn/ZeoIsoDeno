/** Every build of the real rules draws models that Voxel Building lists. */
import { assert, assertEquals } from "jsr:@std/assert";
import { modelsOfBuild } from "@iso-engine/game/sites/eraLook.ts";
import { singleBuildings } from "../../../iso-game/3d/singleBuildings.ts";
import { readState } from "../configFiles.ts";

Deno.test("Voxel Building lists every model the rules' buildings draw", async () => {
  const state = await readState(), rules = state.rules as Parameters<typeof singleBuildings>[0];
  const list = singleBuildings(rules), ids = new Set(list.map((b) => b.id));
  const builds = Object.values(rules).flatMap((d) => d.builds ?? []).filter((b) => b.look); // a later age may only add to a build
  assert(builds.length > 100);
  assertEquals(builds.flatMap((b) => modelsOfBuild(b).filter((m) => !ids.has(m)).map((m) => `${b.id}: ${m}`)), []);
});
