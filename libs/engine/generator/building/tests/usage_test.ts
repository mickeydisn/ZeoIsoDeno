import { assert, assertEquals } from "@std/assert";
import { assetUsage, buildingAssetUses } from "../assets/usage.ts";
import { checkTileAssets } from "../assets/check.ts";
import { assetLabelsOf, configGraph, type GraphEntry } from "../../../config/relations.ts";
import type { ConfigDomainId } from "../../../config/pipeline.ts";

const root = new URL("../../../../../iso-config/", import.meta.url);
function readDomain(domain: ConfigDomainId): GraphEntry[] {
  const dir = new URL(`${domain}/`, root);
  return [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => ({
    domain,
    name: e.name.slice(0, -5),
    value: JSON.parse(Deno.readTextFileSync(new URL(e.name, dir))),
  }));
}
// The real buildings, and the old ones kept for the tests (house_a, manor_a, …).
const fixtures = new URL("./fixtures/", import.meta.url);
const buildings = [
  ...readDomain("generator-building"),
  ...[...Deno.readDirSync(fixtures)].filter((e) => e.name.endsWith(".json")).map((e) => ({
    domain: "generator-building" as ConfigDomainId,
    name: e.name.slice(0, -5),
    value: JSON.parse(Deno.readTextFileSync(new URL(e.name, fixtures))),
  })),
];
const assets = readDomain("asset-manager");
const house = buildings.find((b) => b.name === "house_a")!.value;

Deno.test("buildingAssetUses: every asset of every variant, with its tile, layer and place", () => {
  const cfg = {
    listFaceKey: [
      { name: "W", layer: "WH", variants: [
        { weight: 3, assets: [{ key: "wallBlock", keyR: 0 }, { key: "roofPoint_NE#H0" }] },
        { weight: 1, assets: [{ key: "wallWindow" }] },
      ] },
      { name: "G", layer: "X", variants: [] },
    ],
  };
  assertEquals(buildingAssetUses("b", cfg), [
    { label: "wallBlock", building: "b", tile: "W", layer: "WH", variant: 0, index: 0 },
    { label: "roofPoint", building: "b", tile: "W", layer: "WH", variant: 0, index: 1 },
    { label: "wallWindow", building: "b", tile: "W", layer: "WH", variant: 1, index: 0 },
  ]);
  assertEquals(buildingAssetUses("x", null), []);
  assertEquals(buildingAssetUses("x", { listFaceKey: [{ variants: [{ assets: [null, { key: 3 }] }] }] }), []);
});

Deno.test("assetUsage: wallBlock is drawn by house_a and manor_a", () => {
  const usage = assetUsage(buildings);
  const users = new Set((usage.get("wallBlock") ?? []).map((u) => u.building));
  assert(users.has("house_a") && users.has("manor_a"), [...users].join());
  assert(usage.get("wallBlock")!.every((u) => u.tile && u.variant === 0));
});

Deno.test("config graph: house_a reads Town1, Town1 is read by house_a", () => {
  const g = configGraph([...assets, ...buildings]);
  assert(g.reads.get("generator-building/house_a")!.has("asset-manager/Town1"));
  assert(g.downstream("asset-manager/Town1").includes("generator-building/house_a"));
  // A building that draws nothing reads no asset config.
  assertEquals([...g.reads.get("generator-building/_preset-ground")!], []);
});

Deno.test("config graph: a building with a label found nowhere reads every asset config", () => {
  const b: GraphEntry = { domain: "generator-building", name: "b", value: { listFaceKey: [{ name: "a", variants: [{ weight: 1, assets: [{ key: "nope" }] }] }] } };
  const g = configGraph([...assets, b]);
  // Every one but the Voxel Building's exports (src in voxel-building/), which read the buildings.
  const own = assets.filter((a) => !String((a.value as { src?: string }).src ?? "").startsWith("voxel-building/"));
  assertEquals(g.reads.get("generator-building/b")!.size, own.length);
});

Deno.test("checkTileAssets: unknown keys, keyR, weights, names", () => {
  const cfg = {
    startTileOptions: [{ name: "A", variants: [] }],
    listFaceKey: [
      { name: "A", variants: [{ weight: 1, assets: [{ key: "known", keyR: 4 }, { key: "ghost" }] }] },
      { variants: [{ weight: 0, assets: [] }, { weight: 0, assets: [] }] },
      { name: "C", variants: [{ weight: -1, assets: [{ key: "" }] }] },
    ],
  };
  const issues = checkTileAssets(cfg, new Set(["known"]));
  const msgs = issues.map((i) => i.message);
  assertEquals(msgs, [
    "A: name used twice (startTileOptions and listFaceKey)",
    "A / variant 1: known keyR 4 is not 0..3",
    'A / variant 1: unknown asset "ghost"',
    "listFaceKey[1]: tile has no name",
    "listFaceKey[1]: every variant weighs 0 (nothing drawn)",
    "C / variant 1: weight -1 is not a number ≥ 0",
    "C / variant 1: asset 1 has no key",
    "C: every variant weighs 0 (nothing drawn)",
  ]);
  assertEquals(issues[2], { level: "warning", message: msgs[2], tile: "A", list: "listFaceKey", at: 0, variant: 0, asset: 1 });
  assertEquals(checkTileAssets(cfg, null).filter((i) => i.message.includes("unknown")), []);
});

Deno.test("checkTileAssets: the real buildings have no errors", () => {
  const labels = new Set(assets.flatMap((a) => assetLabelsOf(a.value)));
  for (const b of buildings) {
    const errors = checkTileAssets(b.value, labels).filter((i) => i.level === "error");
    assertEquals(errors, [], b.name);
  }
  assert(buildingAssetUses("house_a", house).length > 10);
});
