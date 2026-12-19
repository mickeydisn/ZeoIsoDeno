/**
 * The real configs of iso-config/asset-voxel-building: valid, in the stable
 * format, each look's building found, and the composer / Asset Manager configs
 * up to date with the looks' rows (else: run tools/exports.ts).
 */
import { assert, assertEquals } from "@std/assert";
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { checkKit, checkLook, formatKit, formatLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { assetConfigFor, lookGroup, VOXEL_BUILDING_GEN_DIR } from "@iso-engine/asset/voxelBuilding/exports.ts";
import { allLookRows } from "../tools/exports.ts";

const ROOT = new URL("../../../", import.meta.url);
const root = decodeURIComponent(ROOT.pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");

async function texts(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for await (const e of Deno.readDir(new URL(dir, ROOT))) {
    if (e.name.endsWith(".json")) out[e.name.slice(0, -5)] = await Deno.readTextFile(new URL(dir + e.name, ROOT));
  }
  return out;
}

Deno.test("kits and looks are valid and formatted", async () => {
  const kits = await texts("iso-config/asset-voxel-building/kits/");
  assert(Object.keys(kits).length >= 4);
  for (const [name, text] of Object.entries(kits)) {
    const { conf, problems } = checkKit(JSON.parse(text));
    assertEquals(problems, [], name);
    assertEquals(formatKit(conf), text.replace(/\r\n/g, "\n"), name);
  }
  const looks = await texts("iso-config/asset-voxel-building/looks/");
  for (const [name, text] of Object.entries(looks)) {
    const { conf, problems } = checkLook(JSON.parse(text));
    assertEquals(problems, [], name);
    assertEquals(formatLook(conf), text.replace(/\r\n/g, "\n"), name);
    for (const l of Object.values(conf.layers)) assert(l.kit in kits, `${name}: kit ${l.kit}`);
  }
});

Deno.test("composer and Asset Manager configs match the looks' rows", async () => {
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const rows = await allLookRows(store);
    assert(Object.keys(rows).length > 0);
    const composer = (await store.read("asset-composer", VOXEL_BUILDING_GEN_DIR))!.value as { groups: { name: string; rows: unknown[] }[] };
    for (const [name, r] of Object.entries(rows)) {
      const group = composer.groups.find((g) => g.name === lookGroup(name));
      assertEquals(group?.rows.length, r.length, `composer group ${lookGroup(name)}: run tools/exports.ts`);
      const manager = (await store.read("asset-manager", lookGroup(name)))!.value as { images: unknown[] };
      assertEquals(manager.images, assetConfigFor(name, r).images, `asset-manager/${lookGroup(name)}: run tools/exports.ts`);
    }
  } finally {
    store.close();
  }
});
