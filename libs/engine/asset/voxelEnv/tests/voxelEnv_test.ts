import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { formDraw, type Pt } from "../../../iso/tileOutline.ts";
import { defaultTileIso } from "../../tileIso/model.ts";
import { ASSET_DIRS_4 } from "../../../config/paths.ts";
import { DIR_TURNS } from "../../tileIso/tileIsoConfig.ts";
import { checkModel, checkSheet, formatModel, formatSheet } from "../conf.ts";
import { generateModel } from "../generate.ts";
import { mergeParams, pick, pickInt, subRng } from "../params.ts";
import { hullFaces, polyNormal, primFaces } from "../primitives.ts";
import { renderMesh } from "../render.ts";
import { renderSheet } from "../sheet.ts";
import { stylize } from "../stylize.ts";
import type { ModelConf, Primitive, SheetConf } from "../types.ts";

const CUBE: ModelConf = { version: 1, archetype: "block", style: "lowpoly", description: "", palette: {}, params: {} };

/** Signed distance of p to a convex polygon (negative inside). */
function polyDist(poly: Pt[], p: Pt): number {
  let inside = true, best = Infinity, sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y, l2 = ex * ex + ey * ey;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
    best = Math.min(best, Math.hypot(p.x - a.x - t * ex, p.y - a.y - t * ey));
    const c = Math.sign(ex * (p.y - a.y) - ey * (p.x - a.x));
    if (c && sign && c !== sign) inside = false;
    if (c) sign = c;
  }
  return inside ? -best : best;
}

Deno.test("voxel env: a 1x1x1 block fills the tile guide's cube, in every direction, and rises 78 px", () => {
  const mesh = generateModel(CUBE, 1);
  for (const dir of ASSET_DIRS_4) {
    const img = renderMesh(mesh, { turns: DIR_TURNS[dir] });
    const hull = formDraw(defaultTileIso().form, dir).hull;
    let wrong = 0, top = Infinity, bottom = -Infinity;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const a = img.data[(y * img.width + x) * 4 + 3];
        const d = polyDist(hull, { x: x + 0.5, y: y + 0.5 });
        if (d < -0.75 && a !== 255) wrong++;
        if (d > 0.75 && a !== 0) wrong++;
        if (a) top = Math.min(top, y), bottom = Math.max(bottom, y);
      }
    }
    assertEquals(wrong, 0, dir);
    assertEquals([top, bottom], [152 - 78, 215], dir);
  }
});

Deno.test("voxel env: the same seed gives the same bytes, another seed another shape", () => {
  const prims = (seed: number): Primitive[] => [
    { shape: "blob", detail: 1, role: "leaf", jitter: 0.2, seed, pos: [0, 0, 0.6], scale: [0.4, 0.4, 0.35] },
    { shape: "frustum", r0: 0.1, r1: 0.06, h: 0.5, sides: 6, role: "bark" },
  ];
  const pal = { leaf: "#2fd1b0", bark: "#d9825b" };
  const a = renderMesh(stylize(prims(7), pal, { seed: 7 }));
  const b = renderMesh(stylize(prims(7), pal, { seed: 7 }));
  const c = renderMesh(stylize(prims(8), pal, { seed: 8 }));
  assertEquals(a.data, b.data);
  assertNotEquals(a.data, c.data);
  assert(a.data.some((v, i) => i % 4 === 3 && v === 255));
});

Deno.test("voxel env: sub-generators are independent and draws stay in their range", () => {
  const t1 = subRng(5, "trunk"), t2 = subRng(5, "trunk"), c = subRng(5, "crown");
  const x = t1();
  assertEquals(x, t2());
  assertNotEquals(x, c());
  const rng = subRng(1, "r");
  for (let i = 0; i < 200; i++) {
    const v = pick([0.2, 0.5], rng);
    assert(v >= 0.2 && v <= 0.5);
    const n = pickInt([3, 5], rng);
    assert(n >= 3 && n <= 5 && Number.isInteger(n));
  }
  assertEquals(pick(1.5, rng), 1.5);
  assertEquals(mergeParams({ a: { b: 1, c: 2 }, d: 3 }, { a: { c: [4, 5] } }, { d: 6 }), { a: { b: 1, c: [4, 5] }, d: 6 });
});

Deno.test("voxel env: convex hull from planes, faces turned outwards", () => {
  const box: [number, number, number, number][] = [[1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1], [0, 0, 1, 1], [0, 0, -1, 1]];
  const faces = hullFaces(box);
  assertEquals(faces.length, 6);
  assert(faces.every((f) => f.length === 4));
  const cut = hullFaces([...box, [1, 1, 1, 2]]); // a corner cut off
  assertEquals(cut.length, 7);
  assertEquals(cut.map((f) => f.length).sort(), [3, 4, 4, 4, 5, 5, 5]);
  // Every face's normal points away from the centre.
  for (const f of primFaces({ shape: "hull", planes: [...box, [1, 1, 1, 2]], role: "rock", rot: [0.3, 0.2, 1], scale: [1, -1, 1] })) {
    const n = polyNormal(f.pts), c = f.pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]);
    assert(n[0] * c[0] + n[1] * c[1] + n[2] * c[2] > 0);
  }
});

Deno.test("voxel env: model and sheet formats are stable and checked", () => {
  const raw = {
    version: 1,
    archetype: "block",
    description: "test",
    palette: { block: "#AABBCC" },
    params: { shade: { heightAO: 0.1 }, size: { h: [0.5, 1.5], w: 0.8 } },
  };
  const { conf, problems } = checkModel(raw);
  assertEquals(problems, []);
  const text = formatModel(conf);
  assertEquals(formatModel(checkModel(JSON.parse(text)).conf), text);
  assert(text.indexOf('"size"') < text.indexOf('"shade"')); // the archetype's order
  assert(text.includes('"h": [0.5, 1.5]') && text.includes('"#aabbcc"'));

  const bad = checkModel({ ...raw, archetype: "block", params: { size: { tall: 2 }, shade: 3 }, palette: { block: "red" } });
  assertEquals(bad.problems.length, 3);
  assertEquals(checkModel({ ...raw, archetype: "nope" }).problems.length, 1);

  const sheet: SheetConf = {
    version: 1,
    out: "voxel-env/VoxTest.png",
    rows: [
      { label: "vox_a", model: "cube", seed: 1 },
      { label: "vox_b", model: "cube", seed: 2, overrides: { size: { h: 0.5 } } },
    ],
  };
  const s = formatSheet(checkSheet(sheet).conf);
  assertEquals(formatSheet(checkSheet(JSON.parse(s)).conf), s);
  assertEquals(s.split("\n").filter((l) => l.includes('"label"')).length, 2);
  assertEquals(checkSheet({ ...sheet, rows: [sheet.rows[0], sheet.rows[0]] }).problems.length, 1);
  assertEquals(checkSheet({ ...sheet, out: "../x.png" }).problems.length, 1);
});

Deno.test("voxel env: a sheet is 4 cells wide, one row per asset, missing models reported", () => {
  const sheet: SheetConf = {
    version: 1,
    out: "voxel-env/VoxTest.png",
    rows: [{ label: "vox_a", model: "cube", seed: 1 }, { label: "vox_b", model: "none", seed: 1 }],
  };
  const { image, missing } = renderSheet(sheet, { cube: CUBE });
  assertEquals([image.width, image.height], [768, 448]);
  assertEquals(missing, ['vox_b: model "none" not found']);
  // NE cell equals the cube alone; the second row is empty.
  assertEquals(image.crop(0, 0, 192, 224).data, renderMesh(generateModel(CUBE, 1)).data);
  assert(image.crop(0, 224, 768, 224).data.every((v) => v === 0));
});

Deno.test("a sheet row switched off: kept by the format, left out of the game's config, the other rows do not move", async () => {
  const { assetConfigFor } = await import("../exports.ts");
  const raw = { version: 1, out: "voxel-env/T.png", rows: [{ label: "a", model: "oak", seed: 1, off: true }, { label: "b", model: "oak", seed: 2 }] };
  const { conf, problems } = checkSheet(raw);
  assertEquals(problems, []);
  assertEquals(JSON.parse(formatSheet(conf)), raw);
  assertEquals(assetConfigFor(conf).images, [{ row: 1, label: "b" }]);
});
