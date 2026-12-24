/** The maps saved from the 3D Render page: made once, listed, read back, names kept inside the folder. */
import { assert, assertEquals } from "@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { addSavedMapRoutes } from "../savedMaps.ts";

Deno.test("a saved map is made once, listed and read back", async () => {
  const router = new Router(), app = new Application();
  addSavedMapRoutes(router, await Deno.makeTempDir());
  app.use(router.routes());
  const ask = async (path: string, body?: object) => {
    const res = (await app.handle(new Request(`http://t/game-world3d/api/worlds${path}`, body ? { method: "PUT", body: JSON.stringify(body) } : {})))!;
    return { status: res.status, body: await res.json() };
  };
  const made = { mapConfig: "default", description: "hills" };
  assertEquals((await ask("/w1", made)).status, 200);
  assertEquals((await ask("/w1", made)).status, 409);
  assertEquals((await ask("/w2", { mapConfig: "none" })).status, 400);
  assertEquals((await ask("")).body.worlds, ["w1"]);
  const back = (await ask("/w1")).body;
  assertEquals([back.description, typeof back.mapFiles.world], ["hills", "string"]);
  assertEquals((await ask("/..%2Fdeno")).status, 404);
  assert((await ask("")).body.configs.default);
});
