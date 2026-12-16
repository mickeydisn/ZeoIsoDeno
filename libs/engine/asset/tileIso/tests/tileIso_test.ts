import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { IsometricProjector, PointIso } from "../../../../../iso-engine/mapIso/utils/simpleIso/IsometricProjector.ts";
import {
  ASSET_DRAW_H,
  ASSET_DRAW_OFFSET_X,
  ASSET_DRAW_OFFSET_Y,
  ASSET_DRAW_W,
} from "../../../../../iso-engine/mapIso/asset/assetPlacement.ts";
import { ASSET_CELL_H, ASSET_CELL_W } from "../../../../../iso-config/Constant.ts";
import { presetById, TILE_ISO, TILE_ISO_PRESETS } from "../tileIsoConfig.ts";
import { bottomChain, convexHull, formDraw, maskArea, masked, project, tileDiamond } from "../shape.ts";
import { defaultTileIso, normalizeTileIso, tileIsoToFile } from "../model.ts";
import { fitPlacement, fitScale, formTargets, medianScale, mergeStats, pixelStats } from "../fit.ts";

/** Cell px of map point (x, y, item level z) as the game draws it (drawAsset.ts), at tile scale `scale`. */
function gameCellPx(x: number, y: number, z: number, scale: number) {
  const proj = new IsometricProjector({ originX: 500, originY: 700, mapGridTileScale: scale, mapGridMod: 1 });
  // drawAsset: the item's level is currentlvl + lvl * mapGridTileScale; the cell's top-left is the anchor + offset * scale.
  const anchor = proj.translatePoint(new PointIso(0, 0, 0));
  const p = proj.translatePoint(new PointIso(x, y, z * scale));
  const left = anchor.x + ASSET_DRAW_OFFSET_X * scale, top = anchor.y + ASSET_DRAW_OFFSET_Y * scale;
  return { x: (p.x - left) * ASSET_CELL_W / (ASSET_DRAW_W * scale), y: (p.y - top) * ASSET_CELL_H / (ASSET_DRAW_H * scale) };
}

Deno.test("tile iso: the guide is where the game draws the tile, at every zoom", () => {
  assertEquals([TILE_ISO.anchorX, TILE_ISO.anchorY, TILE_ISO.stepX, TILE_ISO.stepY, TILE_ISO.levelH], [96, 216, 64, 32, 78]);
  for (const scale of [0.6, 1, 1.4, 2]) {
    for (const [x, y, z] of [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0.5, 0.5, 1], [0.2, 0.7, 2.5]]) {
      const game = gameCellPx(x, y, z, scale), ours = project({ x, y, z });
      assertAlmostEquals(ours.x, game.x, 1e-9);
      assertAlmostEquals(ours.y, game.y, 1e-9);
    }
  }
  // The tile: 128x64, its bottom vertex at (96, 216).
  assertEquals(tileDiamond(), [{ x: 96, y: 216 }, { x: 160, y: 184 }, { x: 96, y: 152 }, { x: 32, y: 184 }]);
});

Deno.test("tile iso: a cube is the tile, raised by one level, and turns with the direction", () => {
  const cube = defaultTileIso().form;
  const d = formDraw(cube, "NE");
  assertEquals(d.base.map((p) => [p.x, p.y]).sort(), tileDiamond().map((p) => [p.x, p.y]).sort());
  assertEquals(Math.min(...d.top!.map((p) => p.y)), 152 - 78);
  assertEquals(d.centre, { x: 96, y: 184 });
  // A slope high on +x in NE is high on +y in NW (a quarter turn).
  const roof = TILE_ISO_PRESETS.find((p) => p.id === "roof")!.form;
  const ridge = (dir: string) => formDraw(roof, dir).lines[0][1];
  assertEquals(ridge("NE"), project({ x: 1, y: 0, z: 1 }));
  const nw = ridge("NW");
  assertAlmostEquals(nw.x, project({ x: 1, y: 1, z: 1 }).x, 1e-9);
  // Without turn, every direction draws the NE form.
  assertEquals(formDraw({ ...roof, turn: false }, "SW").lines, formDraw(roof, "NE").lines);
});

Deno.test("tile iso: hull, bottom chain and masks", () => {
  const hull = convexHull([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 0.2 }, { x: 0, y: 2 }]);
  assertEquals(hull.length, 3);
  assertEquals(bottomChain(tileDiamond()), [{ x: 32, y: 184 }, { x: 96, y: 216 }, { x: 160, y: 184 }]);

  const conf = { ...defaultTileIso(), mask: "tile" as const };
  const area = maskArea(conf, "NE");
  assert(masked(area, 96, 220), "under the bottom vertex");
  assert(!masked(area, 96, 210), "on the tile");
  assert(masked(area, 5, 190), "left of the tile, under its side vertex");
  assert(!masked(area, 5, 180));
  assert(!masked(maskArea(defaultTileIso(), "NE"), 96, 220), "mask off");
  const margin = maskArea({ ...conf, margin: 6 }, "NE");
  assert(!masked(margin, 96, 220));
  const shape = maskArea({ ...conf, mask: "shape" }, "NE");
  assert(masked(shape, 2, 2) && !masked(shape, 96, 150));
});

Deno.test("tile iso: conf file format round-trips, only what is set", () => {
  assertEquals(tileIsoToFile(defaultTileIso()), { form: "box", w: 1, d: 1, h: 1 });
  const wall = normalizeTileIso({ form: "box", w: 1, d: 0.12, h: 1, y: 0.44, rot: 2, turn: false, mask: "base", margin: 3 });
  assertEquals(wall.form, { kind: "box", w: 1, d: 0.12, h: 1, x: 0, y: 0.44, z: 0, t: 0.12, b: 0, rot: 2, turn: false });
  assertEquals(normalizeTileIso(tileIsoToFile(wall)), wall);
  assertEquals(normalizeTileIso(wall), wall, "in-memory shape");
  // Bad values: clamped, or the fallback.
  const bad = normalizeTileIso({ form: "blob", w: 99, rot: 7.4, mask: "all" });
  assertEquals([bad.form.kind, bad.form.w, bad.form.rot, bad.mask], ["box", 4, 3, "off"]);
  assertEquals(normalizeTileIso(null, defaultTileIso("perso")).form.w, 0.4);
});

/** An RGBA buffer w x h with the given opaque rectangles. */
function image(w: number, h: number, rects: [number, number, number, number][]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(w * h * 4);
  for (const [x0, y0, x1, y1] of rects) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px[(y * w + x) * 4 + 3] = 255;
  }
  return px;
}

Deno.test("tile iso fit: pixel stats find the box and the lowest cluster", () => {
  // A canopy, a trunk under it, a stone on the right a bit higher.
  const px = image(192, 224, [[60, 40, 140, 120], [96, 120, 104, 200], [150, 180, 160, 190]]);
  const s = pixelStats(px, 192, 224)!;
  assertEquals(s.box, { x0: 60, y0: 40, x1: 160, y1: 200 });
  assertEquals(s.cluster, { x0: 96, y0: 186, x1: 104, y1: 200 });
  // Two feet close together are one cluster.
  const feet = pixelStats(image(192, 224, [[80, 150, 88, 200], [94, 150, 102, 200]]), 192, 224)!;
  assertEquals([feet.cluster.x0, feet.cluster.x1], [80, 102]);
  assertEquals(pixelStats(new Uint8ClampedArray(16 * 4), 4, 4), null);
});

Deno.test("tile iso fit: cluster, base and shape placements", () => {
  const cube = defaultTileIso().form;
  assertEquals(formTargets(cube, "NE"), { centre: { x: 96, y: 184 }, lowest: { x: 96, y: 216 }, width: 128 });
  // A 64 px wide block standing at the bottom of the cell.
  const s = pixelStats(image(192, 224, [[64, 100, 128, 224]]), 192, 224)!;
  assertEquals(s.bottom, { x0: 64, y0: 221, x1: 128, y1: 224 });
  // Base: bottom-centre (96, 224) to the cube's lowest point (96, 216).
  assertEquals(fitPlacement("base", s, cube, "NE", 1), { scale: 1, offsetX: 0, offsetY: -8 });
  // Shape: twice as wide, then aligned: C + o + 2 * (p - C) = target.
  const scale = fitScale("shape", s, cube, "NE", 1);
  assertEquals(scale, 2);
  const p = fitPlacement("shape", s, cube, "NE", scale);
  assertEquals(p, { scale: 2, offsetX: 0, offsetY: 216 - 112 - 2 * (224 - 112) });
  // Cluster: the trunk's foot on the centre of the base.
  const tree = pixelStats(image(192, 224, [[60, 40, 140, 120], [90, 120, 98, 210]]), 192, 224)!;
  assertEquals(fitPlacement("cluster", tree, cube, "NE", 1), { scale: 1, offsetX: 2, offsetY: -26 });
  assertEquals(medianScale([1, 3, 2]), 2);
  assertEquals(medianScale([1, 2]), 1.5);
});

Deno.test("tile iso fit: animation frames share one placement", () => {
  const a = pixelStats(image(192, 224, [[80, 120, 90, 200], [100, 150, 110, 196]]), 192, 224)!;
  const b = pixelStats(image(192, 224, [[86, 120, 96, 198], [104, 150, 114, 200]]), 192, 224)!;
  const m = mergeStats([a, b])!;
  assertEquals(m.box, { x0: 80, y0: 120, x1: 114, y1: 200 });
  const cube = defaultTileIso().form;
  const one = fitPlacement("cluster", m, cube, "NE", 1);
  assert(one.offsetX !== fitPlacement("cluster", a, cube, "NE", 1).offsetX || one.offsetY !== fitPlacement("cluster", a, cube, "NE", 1).offsetY);
  assertEquals(mergeStats([]), null);
});

Deno.test("tile iso fit: base mode aligns the lowest pixels, not the box centre (a wall on an edge)", () => {
  // A wall going down to the right: its lowest pixels (front corner) are at its right end.
  const rects: [number, number, number, number][] = [];
  for (let i = 0; i < 40; i++) rects.push([110 + i, 120 + i, 111 + i, 170 + i]);
  const s = pixelStats(image(192, 224, rects), 192, 224)!;
  assertEquals([s.bottom.x0, s.bottom.x1, s.bottom.y1], [147, 150, 209]);
  const wall = TILE_ISO_PRESETS.find((p) => p.id === "wall")!.form;
  const t = formTargets(wall, "NE");
  const p = fitPlacement("base", s, wall, "NE", 1);
  // The front corner lands on the wall's lowest base point.
  assertAlmostEquals(148.5 + p.offsetX, t.lowest.x, 0.5);
  assertAlmostEquals(209 + p.offsetY, t.lowest.y, 0.5);
});

Deno.test("tile iso: corner forms (wall L, outer and inner roof corners)", () => {
  const byId = (id: string) => TILE_ISO_PRESETS.find((p) => p.id === id)!.form;
  // Wall corner: an L on the back edges, up to one level; its top vertex is the tile's top, raised.
  const wall = formDraw(byId("wallCorner"), "NE");
  assertEquals(wall.base.length, 6);
  assert(wall.base.some((p) => p.x === 96 && p.y === 152));
  assert(wall.top!.some((p) => p.x === 96 && p.y === 152 - 78));
  // The front vertex of the tile is not part of the L.
  assert(!wall.base.some((p) => p.x === 96 && p.y === 216));
  // The thickness is saved for a wall corner only.
  assertEquals(tileIsoToFile({ form: byId("wallCorner"), mask: "off", margin: 0 }), { form: "corner", w: 1, d: 1, h: 1, t: 0.12 });
  assertEquals(normalizeTileIso({ form: "corner", w: 1, d: 1, h: 1, t: 0.3 }).form.t, 0.3);
  assertEquals(normalizeTileIso({ form: "box", w: 1, d: 1, h: 1, t: 0.3 }).form.t, 0.12);
  // Outer roof corner: its peak over the back vertex, nothing above it; inner: the front corner stays at level 0.
  const hip = formDraw(byId("roofCorner"), "NE");
  assertEquals(Math.min(...hip.hull.map((p) => p.y)), 152 - 78);
  const valley = formDraw(byId("roofValley"), "NE");
  assertEquals(valley.top![0], { x: 96, y: 216 });
  assertEquals(Math.min(...valley.hull.map((p) => p.y)), 152 - 78);
});

Deno.test("tile iso: removed forms read as cube / wall", () => {
  const cube = presetById("cube")!.form, wall = presetById("wall")!.form;
  assertEquals(normalizeTileIso({ form: "tunnel", w: 1, d: 1, h: 1 }).form, cube);
  assertEquals(normalizeTileIso({ form: "cylinder", w: 1, d: 1, h: 1 }).form, cube);
  assertEquals(normalizeTileIso({ form: "box", w: 1, d: 1, h: 0.5 }).form, cube);
  assertEquals(normalizeTileIso({ form: "slope", w: 1, d: 1, h: 0.35 }).form, cube);
  assertEquals(normalizeTileIso({ form: "box", w: 0.16, d: 0.16, h: 1 }).form, cube);
  assertEquals(normalizeTileIso({ form: "box", w: 0.12, d: 1, h: 0.5, x: 0.44 }).form, wall);
  // A custom form close to an old one stays as it is.
  assertEquals(normalizeTileIso({ form: "box", w: 1, d: 1, h: 0.6 }).form.h, 0.6);
});

Deno.test("tile iso: a sloped form starts its slope at b, on straight walls", () => {
  const L = TILE_ISO.levelH;
  // Slope: the low edge at b, the high one at b + h; the base stays on the tile.
  const slope = normalizeTileIso({ form: "slope", w: 1, d: 1, h: 1, b: 0.5 }).form;
  const s = formDraw(slope, "NE");
  assertEquals(s.top![0], { x: 96, y: 216 - 0.5 * L });
  assertEquals(Math.min(...s.hull.map((p) => p.y)), 152 - 1.5 * L);
  assert(s.base.some((p) => p.x === 96 && p.y === 216));
  assertEquals(s.lines.length, 4, "two high corners, two walls under the low edge");
  assertEquals(formDraw({ ...slope, b: 0 }, "NE").lines.length, 2, "no wall when the slope starts at the base");
  // Roof corners and pyramid: raised by b.
  for (const kind of ["roofCorner", "roofValley", "pyramid"]) {
    const top0 = Math.min(...formDraw(normalizeTileIso({ form: kind, w: 1, d: 1, h: 1 }).form).hull.map((p) => p.y));
    const top1 = Math.min(...formDraw(normalizeTileIso({ form: kind, w: 1, d: 1, h: 1, b: 0.5 }).form).hull.map((p) => p.y));
    assertAlmostEquals(top0 - top1, 0.5 * L, 1e-9, kind);
  }
  // Saved when set, for a sloped form only.
  assertEquals(tileIsoToFile({ form: slope, mask: "off", margin: 0 }), { form: "slope", w: 1, d: 1, h: 1, b: 0.5 });
  assertEquals(normalizeTileIso({ form: "box", w: 1, d: 1, h: 1, b: 0.5 }).form.b, 0);
});
