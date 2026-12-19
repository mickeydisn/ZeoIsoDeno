import { assert, assertEquals, assertRejects } from "@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { ConfigError, ConfigStore } from "../../../libs/server/config/store.ts";
import { addConfigRoutes, duplicateBuilding, saveDrawings, summarize } from "../configFiles.ts";
import type { BuildingConfig } from "../web/types.ts";

const realDir = new URL("../../../libs/engine/generator/building/tests/fixtures/", import.meta.url);
const house = JSON.parse(Deno.readTextFileSync(new URL("house_a.json", realDir))) as BuildingConfig;

async function sandbox() {
  const root = await Deno.makeTempDir({ prefix: "building-asset-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  await store.write("generator-building", "house_a", house);
  await store.write("asset-manager", "Town1", {
    version: 1,
    group: "Town1",
    mgroup: "Town",
    src: "t/Town1.png",
    imgType: "default",
    images: [{ label: "wallBlock", row: 0 }],
  });
  return {
    store,
    [Symbol.asyncDispose]: async () => {
      store.close();
      await Deno.remove(root, { recursive: true });
    },
  };
}

Deno.test("save: only the drawing is written; faces and phases stay the stored ones", async () => {
  await using t = await sandbox();
  const stored = (await t.store.read("generator-building", "house_a"))!;
  const sent = structuredClone(house);
  sent.phases = [];
  sent.faceLinks = [];
  sent.listFaceKey[23].face = ["A", "B", "C", "D"];
  sent.listFaceKey[23].variants.push({ weight: 3, name: "window", assets: [{ key: "wallWindow", keyR: 0, h: 1 }] });
  sent.listFaceKey[23].pick = "building";
  const out = await saveDrawings(t.store, "house_a", sent, stored.rev, "page");
  const value = out.value as BuildingConfig;
  assertEquals(value.phases, house.phases);
  assertEquals(value.faceLinks, house.faceLinks);
  assertEquals(value.listFaceKey[23].face, house.listFaceKey[23].face);
  assertEquals(value.listFaceKey[23].variants.length, 2);
  assertEquals(value.listFaceKey[23].pick, "building");
  assert(out.changed && out.rev !== stored.rev);
  assert(out.issues.some((i) => i.message.includes('unknown asset "wallWindow"')));
});

Deno.test("save: an old rev gets 409", async () => {
  await using t = await sandbox();
  const old = (await t.store.read("generator-building", "house_a"))!.rev;
  const sent = structuredClone(house);
  sent.listFaceKey[0].rgb = [1, 2, 3];
  await saveDrawings(t.store, "house_a", sent, old);
  sent.listFaceKey[0].rgb = [4, 5, 6];
  const e = await assertRejects(() => saveDrawings(t.store, "house_a", sent, old), ConfigError);
  assertEquals(e.status, 409);
  await assertRejects(() => saveDrawings(t.store, "nope", sent, undefined), ConfigError);
});

Deno.test("duplicate: a copy under a new name, refused over an existing one", async () => {
  await using t = await sandbox();
  assertEquals((await duplicateBuilding(t.store, "house_a", "house_b")).created, "house_b");
  const copy = (await t.store.read("generator-building", "house_b"))!.value as BuildingConfig;
  assertEquals([copy.id, copy.name], ["house_b", `${house.name} (look b)`], "the same layout: another look");
  assertEquals(copy.listFaceKey, house.listFaceKey);
  await duplicateBuilding(t.store, "house_b", "barn_a");
  const barn = (await t.store.read("generator-building", "barn_a"))!.value as BuildingConfig;
  assertEquals(barn.name, `${house.name} (copy)`, "another name: a new layout, one mark only");
  const e = await assertRejects(() => duplicateBuilding(t.store, "house_a", "house_b"), ConfigError);
  assertEquals(e.status, 409);
});

Deno.test("routes: state, config with ETag, PUT with If-Match, assets", async () => {
  await using t = await sandbox();
  const router = new Router();
  addConfigRoutes(router, t.store);
  const app = new Application();
  app.use(router.routes());
  const call = async (path: string, init?: RequestInit) => {
    const res = (await app.handle(new Request(`http://x/generator-building-asset/api${path}`, init)))!;
    return { status: res.status, headers: res.headers, body: await res.json() };
  };
  const state = await call("/state");
  assertEquals(state.body.buildings.map((b: { name: string }) => b.name), ["house_a"]);
  assertEquals(state.body.buildings[0].coverage.mark, "some");
  const got = await call("/configs/house_a");
  assertEquals(got.headers.get("ETag"), `"${got.body.rev}"`);
  const put = (rev: string) =>
    call("/configs/house_a", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": `"${rev}"` },
      body: JSON.stringify({ ...got.body.value, listFaceKey: got.body.value.listFaceKey.map((x: object) => ({ ...x, rgbT: [9, 9, 9] })) }),
    });
  assertEquals((await put(got.body.rev)).status, 200);
  assertEquals((await put(got.body.rev)).status, 409);
  const assets = await call("/assets");
  assertEquals(assets.body.labels[0].label, "wallBlock");
  assertEquals(assets.body.labels[0].cells.NE, { col: 0, row: 0 });
  assertEquals((await call("/configs/bad..name")).status, 400);
});

Deno.test("summarize: every real building config", () => {
  for (const e of Deno.readDirSync(realDir)) {
    if (!e.name.endsWith(".json")) continue;
    const value = JSON.parse(Deno.readTextFileSync(new URL(e.name, realDir)));
    const s = summarize(e.name.slice(0, -5), value, new Set());
    assertEquals(s.errors, 0, e.name);
    assert(s.coverage.total > 0, e.name);
  }
});
