import { assertEquals } from "@std/assert";
import { assetUsage, assetUses, describeUses, useLink } from "../assets/usage.ts";
import { checkDrawn, checkTileAssets } from "../assets/check.ts";
import { assetLabelsOf } from "../../../asset/assetLabel.ts";

import { FILES, readConf } from "./buildings.ts";

const kit = (key: string) => ({ pieces: { wall: { variants: [{ weight: 1, assets: [{ key }] }] } } });

Deno.test("assetUses: every picture of a kit's pieces, and of the tiles a building draws itself", () => {
  const wall = { variants: [{ weight: 3, assets: [{ key: "wallBlock", keyR: 0 }, { key: "roofPoint_NE#H0" }] }, { weight: 1, assets: [{ key: "wallWindow" }] }] };
  assertEquals(assetUses("asset-building-kit", "k", { pieces: { wall, door: { variants: [] } } }), [
    { label: "wallBlock", domain: "asset-building-kit", name: "k", part: "wall", variant: 0, index: 0 },
    { label: "roofPoint", domain: "asset-building-kit", name: "k", part: "wall", variant: 0, index: 1 },
    { label: "wallWindow", domain: "asset-building-kit", name: "k", part: "wall", variant: 1, index: 0 },
  ]);
  const own = { layers: { H: { kit: "k" } }, tiles: { T1: { draw: { variants: [{ weight: 1, assets: [{ key: "x" }] }] } }, T2: { look3d: {} } } };
  assertEquals(assetUses("building-config", "b", own), [{ label: "x", domain: "building-config", name: "b", part: "T1", variant: 0, index: 0 }]);
  assertEquals(assetUses("asset-building-kit", "x", null), []);
  assertEquals(assetUses("asset-building-kit", "x", { pieces: { wall: { variants: [{ assets: [null, { key: 3 }] }] } } }), []);
});

Deno.test("assetUsage: who draws a label, and the link to it", () => {
  const usage = assetUsage([{ domain: "asset-building-kit", name: "a", value: kit("w") }, { domain: "asset-building-kit", name: "b", value: kit("w") }]);
  assertEquals(describeUses(usage.get("w")!), "a (wall), b (wall)");
  assertEquals(useLink(usage.get("w")![0]), "/asset-building-kit/#a/wall");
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

Deno.test("checkDrawn: every picture of the real kits and buildings is known by the Asset Manager", () => {
  const labels = new Set(Object.values(readConf("asset-manager")).flatMap((a) => assetLabelsOf(a)));
  for (const [name, v] of [...Object.entries(FILES.kits), ...Object.entries(FILES.buildings)]) {
    assertEquals(checkDrawn(v, labels).map((i) => i.message), [], name);
  }
});
