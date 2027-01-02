/**
 * The game worker loads every asset group that is not `lazy`.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { AssetLoaderOpti } from "@iso-game/render/asset/assetLoaderOpti.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";

/** The groups `AssetLoaderOpti.create()` asks the sheets of, when the server answers `configs`. */
async function loadedOf(configs: TypeAssetGroupConfig[]): Promise<string[]> {
  const { fetch } = globalThis, { loadAssetFiles } = AssetLoaderOpti.prototype;
  let asked: TypeAssetGroupConfig[] = [];
  globalThis.fetch = () => Promise.resolve(Response.json(configs));
  AssetLoaderOpti.prototype.loadAssetFiles = (list) => Promise.resolve(void (asked = list));
  try {
    await AssetLoaderOpti.create();
  } finally {
    globalThis.fetch = fetch;
    AssetLoaderOpti.prototype.loadAssetFiles = loadAssetFiles;
  }
  return asked.map((g) => g.group).sort();
}

Deno.test("a lazy group is not loaded with the whole list", async () => {
  const group = { group: "a", mgroup: "life", src: "a.png", images: [] };
  assertEquals(await loadedOf([group, { ...group, group: "b", lazy: true }]), ["a"]);
});
