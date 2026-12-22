import { assertEquals } from "@std/assert";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { renameLabelInBuildings } from "../configFiles.ts";
import { renameAssetLabel } from "@iso-engine/generator/building/assets/rename.ts";

const tile = (name: string, keys: string[]) => ({
  name,
  face: [null, null, null, null],
  variants: [{ weight: 1, assets: keys.map((key) => ({ key, keyR: 0 })) }],
});

Deno.test("renameAssetLabel: every asset of every variant, nothing else", () => {
  const cfg = { id: "b", startTileOptions: [tile("S1", ["wall"])], listFaceKey: [tile("T1", ["wall", "roof"]), tile("T2", ["wallX"])] };
  const { config, count } = renameAssetLabel(cfg, "wall", "wallNew");
  assertEquals(count, 2);
  assertEquals(config.listFaceKey[0].variants[0].assets.map((a) => a.key), ["wallNew", "roof"]);
  assertEquals(config.startTileOptions[0].variants[0].assets[0].key, "wallNew");
  assertEquals(config.listFaceKey[1], cfg.listFaceKey[1]);
  assertEquals(cfg.listFaceKey[0].variants[0].assets[0].key, "wall", "the input is not changed");
  assertEquals(renameAssetLabel(cfg, "nope", "x"), { config: cfg, count: 0 });
});

Deno.test("renameLabelInBuildings: one store write per kit or building that draws the label", async () => {
  const root = await Deno.makeTempDir({ prefix: "rename-label-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const kit = (key: string) => ({ version: 1, role: "house", pieces: { wall: { variants: tile("", [key]).variants } } });
    await store.write("asset-building-kit", "a", kit("wall"));
    await store.write("asset-building-kit", "b", kit("roof"));
    await store.write("building-config", "c", { version: 1, graph: "g", growth: { phases: [] }, layers: {}, tiles: { T1: { draw: kit("wall").pieces.wall } } });
    const writes: string[] = [];
    store.bus.on({}, (c) => c.kind === "put" && writes.push(c.name));
    assertEquals(await renameLabelInBuildings("wall", "wall2", "page", store), {
      changed: [{ domain: "asset-building-kit", name: "a", count: 1 }, { domain: "building-config", name: "c", count: 1 }],
    });
    assertEquals(writes, ["a", "c"]);
    const a = await store.read<{ pieces: { wall: { variants: { assets: { key: string }[] }[] } } }>("asset-building-kit", "a");
    assertEquals(a!.value.pieces.wall.variants[0].assets[0].key, "wall2");
  } finally {
    store.close();
    await Deno.remove(root, { recursive: true });
  }
});
