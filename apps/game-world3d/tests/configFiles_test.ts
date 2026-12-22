import { assertEquals } from "jsr:@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { DEFAULT_RENDER, defaultRenderConf, formatRenderConf } from "../../../libs/3d/renderConf.ts";
import { addRenderRoutes, RENDER_DIR } from "../configFiles.ts";

/** The API over a folder of its own. */
async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "render-" });
  const dir = `${root}/3d-render`, router = new Router(), app = new Application();
  addRenderRoutes(router, dir);
  app.use(router.routes());
  const call = async (path: string, init?: RequestInit) => {
    const res = (await app.handle(new Request(`http://x/game-world3d/api${path}`, init)))!;
    return { status: res.status, body: await res.json() };
  };
  const put = (name: string, value: unknown) => call(`/render/${name}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
  return { call, put, dir, [Symbol.asyncDispose]: () => Deno.remove(root, { recursive: true }) };
}

Deno.test("render API: no folder yet is an empty list; a saved look is read back", async () => {
  await using t = await sandbox();
  assertEquals((await t.call("/state")).body, { configs: {} });
  const look = defaultRenderConf();
  look.shadow.sunHeight = 30;
  assertEquals(await t.put("soir", look), { status: 200, body: { name: "soir" } });
  assertEquals((await t.call("/state")).body.configs.soir, JSON.parse(formatRenderConf(look)));
});

Deno.test("render API: a bad name or a bad value writes nothing", async () => {
  await using t = await sandbox();
  assertEquals((await t.put("..%2Fx", defaultRenderConf())).status, 400);
  assertEquals((await t.put("x", { ...defaultRenderConf(), height: "tall" })).status, 400);
  assertEquals((await t.call("/state")).body, { configs: {} });
});

Deno.test("the saved default look is in the stable writing", async () => {
  const text = (await Deno.readTextFile(`${RENDER_DIR}/${DEFAULT_RENDER}.json`)).replaceAll("\r\n", "\n");
  assertEquals(text, formatRenderConf(JSON.parse(text)));
});
