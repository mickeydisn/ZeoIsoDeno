/** The Quarter Demo: its page and scripts are served, and the phone server only reads (writes get 405). */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { QUARTER_DEMO_MOUNT } from "../serve.ts";
import { servePhone } from "../phone.ts";

const freePort = (): number => {
  const listener = Deno.listen({ hostname: "127.0.0.1", port: 0 });
  const { port } = listener.addr as Deno.NetAddr;
  listener.close();
  return port;
};

/** Runs `run` against a phone server on 127.0.0.1 with a free port, then stops it. */
async function withPhone(run: (base: string) => Promise<void>): Promise<void> {
  const port = freePort(), controller = new AbortController();
  const server = servePhone(port, { hostname: "127.0.0.1", signal: controller.signal });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let tries = 0;; tries++) {
      try {
        (await fetch(`${base}/`, { redirect: "manual" })).body?.cancel();
        break;
      } catch (error) {
        if (tries > 100) throw error;
        await new Promise((ready) => setTimeout(ready, 50));
      }
    }
    await run(base);
  } finally {
    controller.abort();
    await server.catch(() => {});
  }
}

Deno.test("the page is served as html with a viewport, and / leads to it", () =>
  withPhone(async (base) => {
    const root = await fetch(`${base}/`, { redirect: "manual" });
    assertEquals(root.status, 302);
    assertEquals(new URL(root.headers.get("location")!, base).pathname, `${QUARTER_DEMO_MOUNT}/`);
    await root.body?.cancel();

    const page = await fetch(`${base}${QUARTER_DEMO_MOUNT}/`);
    assertEquals(page.status, 200);
    assertStringIncludes(page.headers.get("content-type") ?? "", "text/html");
    assertStringIncludes(await page.text(), 'name="viewport"');
  }));

Deno.test("the scripts of the page compile and are served", () =>
  withPhone(async (base) => {
    for (const file of ["js/main.ts", "js/sceneWorker.ts", "js/growWorker.ts"]) {
      const res = await fetch(`${base}${QUARTER_DEMO_MOUNT}/${file}`);
      assertEquals(res.status, 200, file);
      await res.body?.cancel();
    }
  }));

Deno.test("the rules, buildings, map and plants routes answer", () =>
  withPhone(async (base) => {
    const rules = await (await fetch(`${base}/game-rules/api/state`)).json();
    assertEquals(typeof rules.game, "string");

    const buildings = await fetch(`${base}/building-config/api/buildings`);
    assertEquals(buildings.status, 200);
    assert(Array.isArray(await buildings.json()));

    const map = await (await fetch(`${base}/generator-map/api/state`)).json();
    assert(map.configs);

    const plants = await (await fetch(`${base}/asset-voxel-env/api/state`)).json();
    assert(plants.models && plants.sheets);
  }));

Deno.test("only GET and HEAD: every write gets 405", () =>
  withPhone(async (base) => {
    const writes = [
      ["PUT", `${base}/game-rules/api/state`],
      ["POST", `${base}/building-config/api/kit2d`],
      ["PUT", `${base}/asset-voxel-env/api/sheets/x`],
      ["DELETE", `${base}${QUARTER_DEMO_MOUNT}/`],
    ] as const;
    for (const [method, url] of writes) {
      const res = await fetch(url, { method, body: method === "PUT" || method === "POST" ? "{}" : undefined });
      assertEquals(res.status, 405, `${method} ${url}`);
      await res.body?.cancel();
    }
  }));

Deno.test("a picture of the project is served, nothing outside it", () =>
  withPhone(async (base) => {
    const png = await fetch(`${base}/img/asset-opti/voxel-building/vb_bastion_a.png`);
    assertEquals(png.status, 200);
    assertStringIncludes(png.headers.get("content-type") ?? "", "image/png");
    await png.body?.cancel();

    for (const path of ["/img/../deno.json", "/img/%2e%2e/deno.json", "/img/%2e%2e%2fdeno.json"]) {
      const res = await fetch(`${base}${path}`);
      assert(res.status !== 200, path);
      assert(!(await res.text()).includes('"imports"'), path);
    }
  }));
