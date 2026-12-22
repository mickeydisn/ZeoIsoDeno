import { assert, assertEquals } from "@std/assert";
import { edgeMiddle, isoPoint, paintOrder, splitKey, spritesBox, stackSprites, tileDiamond } from "../web/asset/assetStack.ts";
import { labelMatches, pickerSections, pushRecent } from "../web/asset/assetPicker.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import { ASSET_DRAW_OFFSET_X, ASSET_DRAW_OFFSET_Y, ISO_LVL_SCALE } from "@iso-engine/iso/placement.ts";

Deno.test("assetStack: iso points, the tile diamond, edge middles", () => {
  assertEquals(isoPoint(0, 0), { x: 0, y: 0 });
  assertEquals(isoPoint(1, 0), { x: 32, y: -16 });
  assertEquals(isoPoint(0, 1), { x: -32, y: -16 });
  assertEquals(isoPoint(0, 0, 1), { x: 0, y: -ISO_LVL_SCALE });
  assertEquals(tileDiamond(0, 0), [{ x: 0, y: 0 }, { x: 32, y: -16 }, { x: 0, y: -32 }, { x: -32, y: -16 }]);
  // N (y - 1) is the bottom-right edge, its outside points down-right.
  const n = edgeMiddle(0, 0, 0);
  assertEquals(n.at, { x: 16, y: -8 });
  assert(n.out.x > 0 && n.out.y > 0);
  assertEquals(edgeMiddle(0, 0, 2).at, { x: -16, y: -24 });
});

Deno.test("assetStack: splitKey", () => {
  assertEquals(splitKey("wallBlock_NE#H4_S20"), { label: "wallBlock", dir: "NE", sufix: "#H4_S20" });
  assertEquals(splitKey("roof_SW"), { label: "roof", dir: "SW", sufix: "" });
  assertEquals(splitKey("thing"), { label: "thing", dir: "NE", sufix: "" });
});

Deno.test("assetStack: a stack placed like the game (rotation, height, offset, order)", () => {
  const assets = [
    { key: "roof", keyR: 3, h: 2, sufix: "#H0_S1" },
    { key: "wall", keyR: 0, h: 1 },
    { key: "", h: 5 },
  ];
  const s0 = stackSprites(assets, 0);
  assertEquals(s0.map((s) => [s.label, s.dir, s.sufix]), [["roof", "SE", "#H0_S1"], ["wall", "NE", ""]]);
  // keyR is the picture at r0; r 1 takes the next one, as the tile turns (place.ts: _NE _NW _SW _SE).
  assertEquals(stackSprites(assets, 1).map((s) => s.dir), ["NE", "NW"]);
  assertEquals([s0[1].x, s0[1].y], [ASSET_DRAW_OFFSET_X, -ISO_LVL_SCALE + ASSET_DRAW_OFFSET_Y]);
  // Paint order: by level, so the wall (h 1) before the roof (h 2).
  assertEquals(paintOrder(s0).map((s) => s.label), ["wall", "roof"]);
  // A far tile before a near one.
  const far = stackSprites([{ key: "a" }], 0, { x: 3, y: 3 }, 1);
  const near = stackSprites([{ key: "b", h: 4 }], 0, { x: 0, y: 0 }, 2);
  assertEquals(paintOrder([...near, ...far]).map((s) => s.label), ["a", "b"]);
  // The offset turns with the tile: (0.5, 0) -> (0, 0.5) -> (-0.5, 0).
  assertEquals(stackSprites([{ key: "o", off: { x: 0.5, y: 0 } }], 1)[0].depth, 0.5);
  assertEquals(stackSprites([{ key: "o", off: { x: 0.5, y: 0 } }], 2)[0].depth, -0.5);
  assertEquals(spritesBox([])?.w, undefined);
  assert(spritesBox(s0)!.h > 112);
});

const info = (label: string, group: string, mgroup = "M"): AssetLabelInfo =>
  ({ label, group, mgroup, src: `${group}.png`, w: 192, h: 224, cells: { NE: { col: 0, row: 0 } } });
const labels = [info("wallBlock", "Town1", "Town"), info("roofPoint", "Roof-A", "Roof"), info("rock", "NatureRock", "Nature"), info("wallDoor", "Town1", "Town")];

Deno.test("assetPicker: search, used and recent first, groups by menu group", () => {
  assert(labelMatches(labels[0], "town wall"));
  assert(!labelMatches(labels[0], "roof"));
  const all = pickerSections(labels, { used: ["wallDoor", "nope"], recent: ["rock", "wallDoor"] });
  assertEquals(all.map((s) => s.title), ["Used in this building", "Recent", "NatureRock", "Roof-A", "Town1"]);
  assertEquals(all[0].items.map((l) => l.label), ["wallDoor"]);
  assertEquals(all[1].items.map((l) => l.label), ["rock"]);
  const found = pickerSections(labels, { query: "wall", used: ["rock"] });
  assertEquals(found.map((s) => [s.title, s.items.map((l) => l.label)]), [["Town1", ["wallBlock", "wallDoor"]]]);
  assertEquals(pickerSections(labels, { query: "zzz" }), []);
  assertEquals(pushRecent(["a", "b", "c"], "b", 2), ["b", "a"]);
});
